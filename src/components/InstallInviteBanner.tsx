import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useI18n } from '../i18n';
import { colors, minTouchSize, shadows, spacing, typography } from '../theme';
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
};

/**
 * Light, non-blocking notice for students who open the coach's invite inside
 * Instagram/WhatsApp/…: installing needs the real browser. Shown right away
 * (even before login), dismissible, never covers the screen.
 */
export function InstallInviteBanner({ fromInvite }: Props) {
  const { t } = useI18n();
  const [visible] = useState(
    () => fromInvite && currentInstallEnvironment().case === 'inApp' && !readInstallPrefs().never,
  );
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState<boolean | null>(null);

  useEffect(() => {
    if (visible) trackInstallEvent('guia_instalacao_exibido', { case: 'inApp', source: 'invite_banner' });
  }, [visible]);

  if (!visible || dismissed) return null;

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
        <Pressable
          onPress={async () => setCopied(await copyAppLink('inApp'))}
          accessibilityRole="button"
          style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
        >
          <Text style={styles.primaryLabel}>{copied ? `✓ ${t.installLinkCopied}` : t.installCopyLink}</Text>
        </Pressable>
        <Pressable
          onPress={() => openInstallGuide('invite')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
        >
          <Text style={styles.secondaryLabel}>{t.installBannerHow}</Text>
        </Pressable>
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
  primary: {
    flex: 1,
    minHeight: minTouchSize,
    borderRadius: 999,
    backgroundColor: colors.olive,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  primaryLabel: { fontSize: 14, fontWeight: '600', color: colors.textPrimaryDark, textAlign: 'center' },
  secondary: {
    flex: 1,
    minHeight: minTouchSize,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.olive,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  secondaryLabel: { fontSize: 14, fontWeight: '600', color: colors.olive, textAlign: 'center' },
  failed: { ...typography.caption, color: colors.danger, marginTop: spacing.xs },
  pressed: { opacity: 0.8 },
});
