import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useI18n } from '../i18n';
import { colors, minTouchSize, shadows, spacing, typography } from '../theme';
import { ActionButton } from './ActionButton';
import {
  copyAppLink,
  currentInstallEnvironment,
  openInstallGuide,
  readInstallPrefs,
  trackInstallEvent,
} from '../services/installPrompt';

type Props = {
  /** This visit started from a coach invite link (/convite/CODE). */
  fromInvite: boolean;
  /** Hidden for good once the user moves on (first navigation, e.g. after login). */
  hidden: boolean;
};

/**
 * Light, non-blocking notice for students who open the coach's invite inside
 * Instagram/WhatsApp/…: installing needs the real browser. Shown right away
 * on the first screen (even before login), dismissible, gone after the first
 * navigation so it doesn't keep covering the top of other screens.
 */
export function InstallInviteBanner({ fromInvite, hidden }: Props) {
  const { t } = useI18n();
  const [visible] = useState(
    () => fromInvite && currentInstallEnvironment().case === 'inApp' && !readInstallPrefs().never,
  );
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState<boolean | null>(null);

  useEffect(() => {
    if (visible) trackInstallEvent('guia_instalacao_exibido', { case: 'inApp', source: 'invite_banner' });
  }, [visible]);

  if (!visible || dismissed || hidden) return null;

  return (
    <View style={styles.banner} role="region" aria-label={t.installInAppTitle}>
      <View style={styles.row}>
        <Text style={styles.text}>{t.installBannerText}</Text>
        <Pressable
          onPress={() => setDismissed(true)}
          accessibilityRole="button"
          accessibilityLabel={t.installClose}
          style={styles.close}
        >
          <Text style={styles.closeLabel}>×</Text>
        </Pressable>
      </View>
      <View style={styles.actions}>
        <ActionButton
          label={copied ? `✓ ${t.installLinkCopied}` : t.installCopyLink}
          onPress={async () => setCopied(await copyAppLink('inApp'))}
        />
        <ActionButton label={t.installBannerHow} variant="secondary" onPress={() => openInstallGuide('invite')} />
      </View>
      {copied === false && <Text style={styles.failed}>{t.installCopyFailed}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    // Fixed over the page (web), at the top: the login buttons stay reachable.
    position: 'fixed' as ViewStyle['position'],
    top: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
    maxWidth: 480,
    marginHorizontal: 'auto',
    zIndex: 50,
    backgroundColor: colors.surfaceLight,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderSoftLight,
    padding: spacing.md,
    ...shadows.toast,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  text: { ...typography.body, color: colors.textPrimary, flex: 1, minWidth: 0, lineHeight: 20 },
  close: {
    width: minTouchSize,
    height: minTouchSize,
    margin: -spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeLabel: { fontSize: 22, lineHeight: 22, color: colors.textSecondary },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  failed: { ...typography.caption, color: colors.danger, marginTop: spacing.xs },
});
