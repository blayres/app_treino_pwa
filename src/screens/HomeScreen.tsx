import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { styles } from './HomeScreen.styles';
import { useAppStore } from '../store/useAppStore';
import { colors } from '../theme';
import { SectionCard } from '../components/SectionCard';
import { CalendarFrequency } from '../components/CalendarFrequency';
import { DayWorkouts } from '../components/DayWorkouts';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { useI18n } from '../i18n';
import { PencilIcon } from '../components/PencilIcon';
import { LogoBar } from '../components/LogoBar';
import { ProgramUpdateReminder } from '../components/ProgramUpdateReminder';
import { ActionButton } from '../components/ActionButton';
import { InitialAvatar } from '../components/InitialAvatar';
import { StudentsIcon } from '../components/StudentsIcon';
import { SwitchViewButton } from '../components/SwitchViewButton';
import { getCachedCoachCode, getCoachCode } from '../services/coachService';
import { Skeleton } from '../components/Skeleton';
import { useTourStore, useTourTarget } from '../store/useTourStore';
import { maybeAutoShowInstallGuide } from '../services/installPrompt';
import { getCachedWorkoutsByUser } from '../services/workoutService';
import { scheduleOf, type Schedule } from '../utils/schedule';

type Navigation = NativeStackNavigationProp<RootStackParamList, 'Home'>;

/** The install guide opens after the "workout completed" toast had a moment on screen. */
const INSTALL_GUIDE_DELAY_MS = 1200;

export default function HomeScreen() {
  const navigation = useNavigation<Navigation>();
  const currentUser = useAppStore(state => state.currentUser);
  const calendarRef = useRef<{ refresh: () => void }>(null);
  const hasFocusedOnceRef = useRef(false);
  const installTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [checkInLabel, setCheckInLabel] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [showWorkoutCompleted, setShowWorkoutCompleted] = useState(false);
  // "Treinos da semana" or "Seus treinos" (sequence): known from the cached list at once.
  const [schedule, setSchedule] = useState<Schedule>(() =>
    currentUser ? scheduleOf(getCachedWorkoutsByUser(currentUser.id) ?? []) : 'week',
  );
  const [isCoach, setIsCoach] = useState(() => currentUser ? getCachedCoachCode(currentUser.id) != null : false);
  const toursLoaded = useTourStore((s) => s.seen !== null);
  const startTourIfNew = useTourStore((s) => s.startIfNew);
  const daysRef = useTourTarget('home.days');
  const editRef = useTourTarget('home.edit');
  const frequencyRef = useTourTarget('home.frequency');
  const progressRef = useTourTarget('home.progress');
  const settingsRef = useTourTarget('home.settings');

  const { t } = useI18n();
  const insets = useSafeAreaInsets();

  const refreshHomeData = useCallback(() => {
    calendarRef.current?.refresh();
    setRefreshKey(k => k + 1);
  }, []);

  // Trainers get a shortcut to their students (header, next to the avatar).
  const userId = currentUser?.id;
  useEffect(() => {
    if (!userId) return;
    getCoachCode(userId).then((code) => setIsCoach(code !== null)).catch(() => setIsCoach(false));
  }, [userId]);

  // New users: guided tour once the week's workouts had time to render.
  useFocusEffect(
    useCallback(() => {
      if (!toursLoaded) return;
      const timer = setTimeout(() => startTourIfNew('home'), 900);
      return () => clearTimeout(timer);
    }, [toursLoaded, startTourIfNew]),
  );

  // Shows the "workout completed" toast once, if a finish asked for it.
  const showCompletedToastIfPending = useCallback(() => {
    try {
      if (!sessionStorage.getItem('workoutCompletedToast')) return;
      sessionStorage.removeItem('workoutCompletedToast');
    } catch {
      return;
    }
    setShowWorkoutCompleted(true);
    setTimeout(() => setShowWorkoutCompleted(false), 3000);
    // Moment of value: suggest installing (unless installed, postponed or turned off),
    // only if the user is still on Home by then.
    clearTimeout(installTimerRef.current);
    installTimerRef.current = setTimeout(() => {
      if (navigation.isFocused()) maybeAutoShowInstallGuide();
    }, INSTALL_GUIDE_DELAY_MS);
  }, [navigation]);

  useEffect(() => () => clearTimeout(installTimerRef.current), []);

  useEffect(() => {
    // Also covers finishing a forgotten workout from the prompt while on Home.
    const handleWorkoutSessionUpdated = () => {
      refreshHomeData();
      showCompletedToastIfPending();
    };
    document.addEventListener('workoutSessionUpdated', handleWorkoutSessionUpdated);
    return () => document.removeEventListener('workoutSessionUpdated', handleWorkoutSessionUpdated);
  }, [refreshHomeData, showCompletedToastIfPending]);

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedOnceRef.current) {
        hasFocusedOnceRef.current = true;
        return;
      }

      refreshHomeData();
      showCompletedToastIfPending();
    }, [refreshHomeData, showCompletedToastIfPending]),
  );

  // currentUser is guaranteed by authStatus === 'authenticated' in App.tsx
  if (!currentUser) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right', 'bottom']}>
      {showWorkoutCompleted && (
        <View style={[styles.successToast, { top: insets.top + 16 }]}>
          <Text style={styles.successToastText}>
            ✓ {t.workoutCompleted}
          </Text>
        </View>
      )}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={true}
      >
        <LogoBar />

        <View style={styles.content}>
          <View style={styles.header}>
            <View style={styles.greetingWrapper}>
              <View style={styles.greetingRow}>
                <Text style={styles.greeting} numberOfLines={1} ellipsizeMode="tail">{t.greeting(currentUser.name)}</Text>
                <View style={styles.actionsRow}>
                  {isCoach && (
                    <SwitchViewButton
                      label={t.studentsShortcut}
                      icon={<StudentsIcon size={16} color={colors.olive} />}
                      onPress={() => navigation.navigate('Coach')}
                      accessibilityLabel={t.coachArea}
                    />
                  )}
                  <Pressable
                    ref={settingsRef}
                    onPress={() => navigation.navigate('Settings')}
                    hitSlop={10}
                    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                      styles.settingsButton,
                      hovered && styles.settingsButtonHovered,
                      pressed && styles.settingsButtonPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={t.settings}
                  >
                    <InitialAvatar name={currentUser.name} />
                  </Pressable>
                </View>
              </View>
              <Text style={styles.subtitle}>{t.homeSubtitle}</Text>
            </View>
          </View>

          <ProgramUpdateReminder
            userId={currentUser.id}
            refreshKey={refreshKey}
            onUpdate={() => navigation.navigate('MyWorkout')}
          />

          <View ref={daysRef} collapsable={false}>
            <SectionCard
              title={schedule === 'sequence' ? t.workoutsSequence : t.workoutsThisWeek}
              rightElement={
                <Pressable
                  ref={editRef}
                  onPress={() => navigation.navigate('MyWorkout')}
                  hitSlop={10}
                  style={({ pressed }) => [homeStyles.pencilButton, pressed && homeStyles.pencilButtonPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={t.customizeMyWorkout}
                >
                  <PencilIcon size={15} color={colors.olive} opacity={0.65} />
                </Pressable>
              }
            >
              <DayWorkouts userId={currentUser.id} refreshKey={refreshKey} onSchedule={setSchedule} />
            </SectionCard>
          </View>

          <View ref={frequencyRef} collapsable={false}>
            <SectionCard
              title={t.frequency}
              rightLabel={checkInLabel}
              rightElement={checkInLabel ? undefined : <Skeleton width={40} height={14} />}
            >
              <CalendarFrequency
                ref={calendarRef}
                userId={currentUser.id}
                onLoad={(count, total) => setCheckInLabel(t.checkInCountLabel(count, total))}
              />
            </SectionCard>
          </View>

          <View ref={progressRef} collapsable={false}>
            <SectionCard title={t.progress}>
              <Text style={styles.sectionDescription}>{t.progressSubtitle}</Text>
              <View style={styles.cardAction}>
                <ActionButton label={t.viewMyProgress} onPress={() => navigation.navigate('Progress')} />
              </View>
            </SectionCard>
          </View>

          <SectionCard title={t.myWorkout}>
            <Text style={styles.sectionDescription}>{t.myWorkoutDescription}</Text>
            <View style={styles.cardAction}>
              <ActionButton label={t.customizeMyWorkout} onPress={() => navigation.navigate('MyWorkout')} />
            </View>
          </SectionCard>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const homeStyles = StyleSheet.create({
  pencilButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pencilButtonPressed: {
    opacity: 0.4,
  },
});
