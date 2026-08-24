import { mkdir, open, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(scriptDirectory, '..')
const planPath = path.join(projectRoot, 'src', 'data', 'plan.generated.json')
const imagesDirectory = path.join(projectRoot, 'public', 'food-images')
const defaultManifestPath = path.join(projectRoot, 'Temp', 'food-image-manifest.json')

// Apps in Toss 패키지의 압축 해제 후 100 MB 제한을 바이트 단위로 명시한다.
// 음식 사진은 앱 코드와 다른 정적 리소스를 위해 20 MB를 남기고 80 MB부터 경고한다.
const AIT_UNCOMPRESSED_LIMIT_BYTES = 100_000_000
const FOOD_IMAGE_WARNING_THRESHOLD_BYTES = 80_000_000

const ignoredFileNames = new Set(['README.md'])

function parseArguments(arguments_) {
  let strict = false
  let outputPath = defaultManifestPath

  for (let index = 0; index < arguments_.length; index += 1) {
    const argument = arguments_[index]
    if (argument === '--strict') {
      strict = true
      continue
    }
    if (argument === '--output') {
      const value = arguments_[index + 1]
      if (!value) throw new Error('--output 뒤에 manifest 경로가 필요합니다.')
      outputPath = path.resolve(projectRoot, value)
      index += 1
      continue
    }
    if (argument.startsWith('--output=')) {
      outputPath = path.resolve(projectRoot, argument.slice('--output='.length))
      continue
    }
    throw new Error(`지원하지 않는 옵션입니다: ${argument}`)
  }

  return { outputPath, strict }
}

function megabytes(bytes) {
  return Number((bytes / 1_000_000).toFixed(2))
}

function relativeToProject(filePath) {
  return path.relative(projectRoot, filePath).split(path.sep).join('/')
}

function classifyUnexpectedFile(fileName, expectedIds) {
  const extension = path.extname(fileName)
  const stem = path.basename(fileName, extension)
  if (expectedIds.has(stem) && extension !== '.webp') return 'wrong-extension'
  if (extension.toLowerCase() === '.webp') return extension === '.webp' ? 'unexpected-webp' : 'wrong-extension'
  return 'unsupported-file'
}

async function hasWebpSignature(filePath) {
  const file = await open(filePath, 'r')
  try {
    const header = Buffer.alloc(12)
    const { bytesRead } = await file.read(header, 0, header.length, 0)
    return bytesRead === header.length
      && header.toString('ascii', 0, 4) === 'RIFF'
      && header.toString('ascii', 8, 12) === 'WEBP'
  } finally {
    await file.close()
  }
}

async function buildManifest(outputPath) {
  const plan = JSON.parse(await readFile(planPath, 'utf8'))
  if (!Array.isArray(plan.foods)) throw new Error('plan.generated.json에 foods 배열이 없습니다.')

  const mainFoods = plan.foods.filter((food) => Array.isArray(food.roles) && food.roles.includes('MAIN'))
  const expectedIds = new Set(mainFoods.map((food) => food.id))
  const entries = await readdir(imagesDirectory, { withFileTypes: true })
  const files = entries.filter((entry) => entry.isFile())
  const filesByExactName = new Map(files.map((entry) => [entry.name, entry]))
  const outputFileName = path.dirname(outputPath) === imagesDirectory ? path.basename(outputPath) : null
  const ignoredNames = new Set(ignoredFileNames)
  if (outputFileName) ignoredNames.add(outputFileName)

  const images = []
  const missing = []
  const empty = []
  const invalidWebp = []
  let expectedImageBytes = 0

  for (const food of mainFoods) {
    const expectedFile = `${food.id}.webp`
    const entry = filesByExactName.get(expectedFile)
    if (!entry) {
      const item = { id: food.id, name: food.name, expectedFile }
      missing.push(item)
      images.push({ ...item, status: 'missing', bytes: 0, megabytes: 0 })
      continue
    }

    const fileStat = await stat(path.join(imagesDirectory, entry.name))
    expectedImageBytes += fileStat.size
    const signatureIsValid = fileStat.size > 0 && await hasWebpSignature(path.join(imagesDirectory, entry.name))
    const status = fileStat.size === 0 ? 'empty' : signatureIsValid ? 'present' : 'invalid-webp'
    const item = {
      id: food.id,
      name: food.name,
      expectedFile,
      status,
      bytes: fileStat.size,
      megabytes: megabytes(fileStat.size),
    }
    images.push(item)
    if (status === 'empty') empty.push({ id: food.id, name: food.name, file: expectedFile })
    if (status === 'invalid-webp') invalidWebp.push({ id: food.id, name: food.name, file: expectedFile })
  }

  const unexpectedFiles = []
  let scannedAssetBytes = 0
  for (const entry of files) {
    if (ignoredNames.has(entry.name)) continue
    const fileStat = await stat(path.join(imagesDirectory, entry.name))
    scannedAssetBytes += fileStat.size
    if (filesByExactName.has(entry.name) && expectedIds.has(path.basename(entry.name, '.webp')) && path.extname(entry.name) === '.webp') {
      continue
    }
    unexpectedFiles.push({
      file: entry.name,
      issue: classifyUnexpectedFile(entry.name, expectedIds),
      bytes: fileStat.size,
      megabytes: megabytes(fileStat.size),
    })
  }

  const warnings = []
  if (scannedAssetBytes >= FOOD_IMAGE_WARNING_THRESHOLD_BYTES) {
    warnings.push({
      code: 'food-image-budget-warning',
      message: '음식 이미지 총 용량이 80 MB 경고 임계값에 도달했습니다. AIT의 압축 해제 후 100 MB 제한에는 앱 코드와 다른 리소스도 포함됩니다.',
    })
  }

  const strictIssues = []
  if (missing.length > 0) strictIssues.push(`missing:${missing.length}`)
  if (empty.length > 0) strictIssues.push(`empty:${empty.length}`)
  if (invalidWebp.length > 0) strictIssues.push(`invalid-webp:${invalidWebp.length}`)
  if (unexpectedFiles.length > 0) strictIssues.push(`unexpected-or-invalid:${unexpectedFiles.length}`)
  if (scannedAssetBytes >= AIT_UNCOMPRESSED_LIMIT_BYTES) strictIssues.push('food-images-at-or-over-ait-limit')

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    source: relativeToProject(planPath),
    imagesDirectory: relativeToProject(imagesDirectory),
    expectedRole: 'MAIN',
    limits: {
      aitUncompressedLimitBytes: AIT_UNCOMPRESSED_LIMIT_BYTES,
      aitUncompressedLimitMegabytes: megabytes(AIT_UNCOMPRESSED_LIMIT_BYTES),
      foodImageWarningThresholdBytes: FOOD_IMAGE_WARNING_THRESHOLD_BYTES,
      foodImageWarningThresholdMegabytes: megabytes(FOOD_IMAGE_WARNING_THRESHOLD_BYTES),
    },
    summary: {
      expected: mainFoods.length,
      present: images.filter((image) => image.status === 'present').length,
      missing: missing.length,
      empty: empty.length,
      invalidWebp: invalidWebp.length,
      unexpectedOrInvalid: unexpectedFiles.length,
      expectedImageBytes,
      expectedImageMegabytes: megabytes(expectedImageBytes),
      scannedAssetBytes,
      scannedAssetMegabytes: megabytes(scannedAssetBytes),
      strictReady: strictIssues.length === 0,
    },
    warnings,
    strictIssues,
    missing,
    empty,
    invalidWebp,
    unexpectedFiles,
    images,
  }
}

async function main() {
  const { outputPath, strict } = parseArguments(process.argv.slice(2))
  const manifest = await buildManifest(outputPath)
  await mkdir(path.dirname(outputPath), { recursive: true })
  await writeFile(outputPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

  console.log(`음식 이미지 manifest: ${relativeToProject(outputPath)}`)
  console.log(`MAIN 음식: ${manifest.summary.expected}개`)
  console.log(`준비: ${manifest.summary.present}개 / 누락: ${manifest.summary.missing}개 / 빈 파일: ${manifest.summary.empty}개 / 잘못된 WebP: ${manifest.summary.invalidWebp}개`)
  console.log(`스캔 총 용량: ${manifest.summary.scannedAssetMegabytes.toFixed(2)} MB`)
  for (const warning of manifest.warnings) console.warn(`경고: ${warning.message}`)

  if (strict && !manifest.summary.strictReady) {
    console.error(`strict 검증 실패: ${manifest.strictIssues.join(', ')}`)
    process.exitCode = 1
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
