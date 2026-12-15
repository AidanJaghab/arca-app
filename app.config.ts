import { withEntitlementsPlist, type ConfigPlugin } from 'expo/config-plugins';
import type { ExpoConfig } from 'expo/config';

const stripPaidEntitlements: ConfigPlugin = (config) =>
  withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    delete c.modResults['com.apple.developer.applesignin'];
    return c;
  });

export default ({ config }: { config: ExpoConfig }): ExpoConfig => {
  if (!process.env.FREE_ACCOUNT) return config;
  return stripPaidEntitlements({
    ...config,
    ios: { ...config.ios, usesAppleSignIn: false },
    extra: { ...config.extra, appleSignIn: false },
    plugins: (config.plugins ?? []).filter((p) => (typeof p === 'string' ? p : p[0]) !== 'expo-apple-authentication'),
  });
};
