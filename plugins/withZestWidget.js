const { withEntitlementsPlist, withPlugins } = require('@expo/config-plugins');

const APP_GROUP_IDENTIFIER = 'group.com.estacio.zest';

/**
 * Expo Config Plugin para configurar App Groups do iOS WidgetKit
 */
const withAppGroupEntitlement = (config) => {
  return withEntitlementsPlist(config, (modConfig) => {
    const entitlements = modConfig.modResults;
    const existingGroups = entitlements['com.apple.security.application-groups'] || [];

    if (!existingGroups.includes(APP_GROUP_IDENTIFIER)) {
      entitlements['com.apple.security.application-groups'] = [
        ...existingGroups,
        APP_GROUP_IDENTIFIER,
      ];
    }

    return modConfig;
  });
};

const withZestWidget = (config) => {
  return withPlugins(config, [withAppGroupEntitlement]);
};

module.exports = withZestWidget;
