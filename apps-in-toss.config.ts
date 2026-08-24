import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // TODO: 앱인토스 콘솔에서 등록한 실제 appName으로 교체하세요.
  appName: 'today-menu',
  brand: {
    primaryColor: '#FF6B35',
  },
  permissions: [{ name: 'geolocation', access: 'access' }],
  webView: {
    bounces: false,
    pullToRefreshEnabled: false,
    allowsBackForwardNavigationGestures: false,
  },
  webBundleDir: 'dist',
});
