import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import { useI18n } from '../i18n';
import { colors, minTouchSize, spacing, typography } from '../theme';
import { BottomSheet } from './BottomSheet';
import { ActionButton } from './ActionButton';
import { AddToHomeIcon, ArrowDownIcon, CopyIcon, ShareIcon } from './InstallIcons';
import { showAlert } from '../store/useDialogStore';
import { useInstallStore, type InstallGuideSource } from '../store/useInstallStore';
import {
  closeInstallGuide,
  copyAppLink,
  currentInstallEnvironment,
  neverShowInstallGuide,
  promptInstall,
  shareableAppUrl,
  snoozeInstallGuide,
  trackInstallEvent,
} from '../services/installPrompt';
import type { InstallEnvironment } from '../utils/installEnvironment';

/**
 * "Add to home screen" guide, in a bottom sheet. Rendered once in App; opened
 * with openInstallGuide(source) from the finished-workout moment, Settings,
 * the guided tour or the invite banner. Shows the steps for this browser
 * (utils/installEnvironment). Never blocks anything: always closable.
 */
export function InstallGuideHost() {
  const { t } = useI18n();
  const source = useInstallStore((s) => s.guideSource);
  const promptAvailable = useInstallStore((s) => s.promptAvailable);
  const installedNow = useInstallStore((s) => s.installedNow);
  // While the sheet slides out (source already null), keep showing what it showed.
  const lastSourceRef = useRef<InstallGuideSource>('settings');
  if (source) lastSourceRef.current = source;
  const shownSource = source ?? lastSourceRef.current;
  // Re-read at each opening and when Android's prompt arrives or is used (button ↔ menu steps).
  const env = useMemo(() => currentInstallEnvironment(), [shownSource, source !== null, promptAvailable, installedNow]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownEnvRef = useRef(env);
  if (source) shownEnvRef.current = env;
  const shownEnv = source ? env : shownEnvRef.current;

  useEffect(() => {
    if (source) trackInstallEvent('guia_instalacao_exibido', { case: env.case, source });
    // Once per opening, with the case seen at that moment.
  }, [source]); // eslint-disable-line react-hooks/exhaustive-deps

  // Just installed (appinstalled, from our button or the browser menu): confirm once.
  useEffect(() => {
    if (installedNow) showAlert('', useI18n.getState().t.installDone);
  }, [installedNow]);

  // Opened by itself (after a workout): closing means "Agora não".
  const automatic = shownSource === 'workout';
  const close = () => {
    if (source === 'workout') snoozeInstallGuide();
    closeInstallGuide();
  };

  return (
    <BottomSheet visible={source !== null} onClose={close} sheetStyle={styles.sheet}>
      <ScrollView contentContainerStyle={styles.content}>
        <InstallGuideContent env={shownEnv} promptAvailable={promptAvailable} onInstalled={closeInstallGuide} />
        {automatic ? (
          <View style={styles.footer}>
            <ActionButton label={t.installNotNow} variant="secondary" onPress={close} />
            <Pressable
              onPress={() => {
                neverShowInstallGuide();
                closeInstallGuide();
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.never, pressed && styles.pressed]}
            >
              <Text style={styles.neverLabel}>{t.installNever}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.footer}>
            <ActionButton label={t.installClose} variant="secondary" onPress={close} />
          </View>
        )}
        {/* iPhone Safari: its bar (Share / ⋯) is right under this sheet. */}
        {shownEnv.case === 'iosSafari' && !shownEnv.tablet && (
          <View style={styles.arrowRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text style={styles.arrowHint}>{t.installArrowHint}</Text>
            <View style={styles.arrow}>
              <ArrowDownIcon size={22} color={colors.olive} />
            </View>
          </View>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

type ContentProps = {
  env: InstallEnvironment;
  promptAvailable: boolean;
  onInstalled: () => void;
};

/** The steps for one environment (also what the tests render). */
export function InstallGuideContent({ env, promptAvailable, onInstalled }: ContentProps) {
  const { t } = useI18n();

  switch (env.case) {
    case 'inApp': {
      const browser = env.platform === 'ios' ? 'Safari' : 'Chrome';
      const menu = env.platform === 'ios' ? '⋯' : '⋮';
      return (
        <>
          <Header title={t.installInAppTitle} text={t.installInAppText(env.inAppName)} />
          {env.inAppHasOpenInBrowser && <Step n={1} title={t.installInAppMenu(menu)} icon={<Glyph>{menu}</Glyph>} />}
          <Text style={styles.paragraph}>
            {env.inAppHasOpenInBrowser ? t.installInAppCopy(browser) : t.installInAppCopyOnly(browser)}
          </Text>
          <CopyLink installCase={env.case} />
        </>
      );
    }

    case 'iosSafari':
      return (
        <>
          <Header title={t.installTitle} text={t.installIntro} />
          <Step n={1} title={t.installIosStepShare} hint={t.installIosStepShareHint} icon={<ShareIcon />} />
          <Step n={2} title={t.installIosStepAdd} hint={t.installIosStepAddHint} icon={<AddToHomeIcon />} />
          <Step n={3} title={t.installIosStepConfirm} />
          <Text style={styles.note}>{t.installIosMissing}</Text>
        </>
      );

    case 'iosOther':
      return (
        <>
          <Header title={t.installIosOtherTitle} text={t.installIosOtherText} />
          <Step n={1} title={t.installStepCopy} icon={<CopyIcon />} />
          <CopyLink installCase={env.case} />
          <Step n={2} title={t.installStepOpenSafari} />
          <Step n={3} title={t.installStepShareAdd} icon={<ShareIcon />} />
          <Text style={styles.note}>{t.installIosOtherAlt(env.browserName ?? 'Chrome')}</Text>
        </>
      );

    case 'androidPrompt':
      return (
        <>
          <Header title={t.installTitle} text={t.installIntro} />
          <PromptButton onInstalled={onInstalled} />
        </>
      );

    case 'androidManual':
      return (
        <>
          <Header title={t.installTitle} text={t.installIntro} />
          <Step n={1} title={t.installAndroidStepMenu} icon={<Glyph>⋮</Glyph>} />
          <Step n={2} title={t.installAndroidStepAdd} icon={<AddToHomeIcon />} />
        </>
      );

    case 'desktop':
      // Chrome/Edge on a computer can install too; otherwise, point to the phone.
      return promptAvailable ? (
        <>
          <Header title={t.installTitle} text={t.installIntro} />
          <PromptButton onInstalled={onInstalled} />
        </>
      ) : (
        <Header title={t.installTitle} text={t.installDesktopText} />
      );

    case 'installed':
    default:
      return <Header title={t.installTitle} text={t.installDone} />;
  }
}

function Header({ title, text }: { title: string; text: string }) {
  return (
    <View style={styles.header}>
      <Image source={require('../../assets/icons/icon-192.png')} style={styles.appIcon} accessibilityIgnoresInvertColors />
      <View style={styles.headerText}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        <Text style={styles.paragraph}>{text}</Text>
      </View>
    </View>
  );
}

function Step({ n, title, hint, icon }: { n: number; title: string; hint?: string; icon?: React.ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberLabel}>{n}</Text>
      </View>
      <View style={styles.stepText}>
        <Text style={styles.stepTitle}>{title}</Text>
        {hint ? <Text style={styles.stepHint}>{hint}</Text> : null}
      </View>
      {icon ? <View style={styles.stepIcon}>{icon}</View> : null}
    </View>
  );
}

function Glyph({ children }: { children: string }) {
  return <Text style={styles.glyph}>{children}</Text>;
}

/** "Copiar link" + the link itself, selectable for a manual copy if the clipboard is blocked. */
export function CopyLink({ installCase }: { installCase: InstallEnvironment['case'] }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const url = shareableAppUrl();
  return (
    <View style={styles.copyBox}>
      <TextInput
        value={url}
        editable={false}
        selectTextOnFocus
        style={styles.link}
        accessibilityLabel={t.installAppLink}
      />
      <ActionButton
        label={t.installCopyLink}
        onPress={async () => setStatus((await copyAppLink(installCase)) ? 'copied' : 'failed')}
      />
      {status !== 'idle' && (
        <Text style={status === 'copied' ? styles.copied : styles.copyFailed} accessibilityLiveRegion="polite">
          {status === 'copied' ? `✓ ${t.installLinkCopied}` : t.installCopyFailed}
        </Text>
      )}
    </View>
  );
}

/** Our "Instalar FIT" button: opens the browser's install dialog (beforeinstallprompt). */
function PromptButton({ onInstalled }: { onInstalled: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <View style={styles.promptBox}>
      <ActionButton
        label={t.installAndroidButton}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          const outcome = await promptInstall();
          setBusy(false);
          // Dismissed: the guide stays (the menu steps show, as the prompt is spent).
          if (outcome === 'accepted') onInstalled();
        }}
      />
    </View>
  );
}

// Web-only animation props are not in React Native's style types.
const bounce = {
  animationKeyframes: [{ '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(6px)' } }],
  animationDuration: '1.2s',
  animationIterationCount: 'infinite',
  animationTimingFunction: 'ease-in-out',
} as unknown as ViewStyle;

const styles = StyleSheet.create({
  sheet: { maxHeight: '88%', paddingBottom: spacing.lg },
  content: { padding: spacing.lg, paddingBottom: spacing.sm },
  header: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', marginBottom: spacing.lg },
  appIcon: { width: 48, height: 48, borderRadius: 12 },
  headerText: { flex: 1, minWidth: 0 },
  title: { ...typography.h3, marginBottom: spacing.xs },
  paragraph: { ...typography.body, lineHeight: 20 },
  note: { ...typography.caption, lineHeight: 17, marginTop: spacing.sm },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.olive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberLabel: { fontSize: 14, fontWeight: '700', color: colors.textPrimaryDark },
  stepText: { flex: 1, minWidth: 0 },
  stepTitle: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  stepHint: { ...typography.caption, marginTop: 2 },
  stepIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.surfaceMutedLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 20, lineHeight: 22, fontWeight: '700', color: colors.olive },
  copyBox: { gap: spacing.sm, marginVertical: spacing.sm },
  link: {
    ...typography.body,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.borderSoftLight,
    borderRadius: 10,
    backgroundColor: colors.surfaceMutedLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.textSecondary,
  },
  copied: { ...typography.caption, color: colors.deltaUpText, fontWeight: '600' },
  copyFailed: { ...typography.caption, color: colors.danger },
  promptBox: { marginTop: spacing.xs },
  arrowRow: { alignItems: 'center', marginTop: spacing.lg, gap: spacing.xs },
  arrowHint: { ...typography.caption, color: colors.olive, fontWeight: '600' },
  arrow: bounce,
  footer: { marginTop: spacing.lg, gap: spacing.xs, alignItems: 'stretch' },
  never: { minHeight: minTouchSize, alignItems: 'center', justifyContent: 'center' },
  neverLabel: { ...typography.caption, color: colors.textSecondary, textDecorationLine: 'underline' },
  pressed: { opacity: 0.72 },
});
