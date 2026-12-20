import type { ConfigContext, ExpoConfig } from 'expo/config';
import { resolvePagesBaseUrl } from './scripts/pages-base-url.cjs';

export default ({ config }: ConfigContext): ExpoConfig => {
  const baseUrl = resolvePagesBaseUrl();
  if (baseUrl) {
    config.experiments = { ...config.experiments, baseUrl };
  }
  return config as ExpoConfig;
};
