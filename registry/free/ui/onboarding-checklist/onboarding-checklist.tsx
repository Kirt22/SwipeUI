// swipeui:onboarding-checklist@2.1.0
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Checkbox } from '@/components/swipeui/ui/checkbox';
import { Progress } from '@/components/swipeui/ui/progress';
import { Text } from '@/components/swipeui/ui/text';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
export type OnboardingTask = {
  /** Stable task identifier. */
  id: string;
  /** Task name. */
  label: string;
  /** Optional task guidance. */
  description?: string;
  /** Application-owned completion state. */
  completed: boolean;
  /** Optional task route or action. */
  onPress?: () => void;
  /** Prevent invoking the task. */
  disabled?: boolean;
};
import { cn } from '@/components/swipeui/lib/cn';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
export type OnboardingChecklistProps = {
  /** Card or transparent surface. @default 'elevated' */
  appearance?: 'elevated' | 'transparent';
  /** Completion summary visibility. @default true */
  showProgress?: boolean;
  /** Setup heading. @default 'Get started' */
  title?: string;
  /** Tasks; completion belongs to the application. */
  tasks: readonly OnboardingTask[];
  /** Optional manual completion handler; otherwise a task opens its onPress action. */
  onTaskChange?: (id: string, completed: boolean) => void;
  /** Shared toggle/number/press feel. */
  motion?: MotionOverride;
  /** Action haptics. @default true */
  haptics?: boolean;
  /** Root classes. */
  className?: string;
  /** Native layout escape hatch. */
  style?: StyleProp<ViewStyle>;
  /** Root ID. */
  testID?: string;
};
/** Application-owned setup tasks with drawn checks, a completion summary and explicit task actions. */
export function OnboardingChecklist({
  title = 'Get started',
  appearance = 'elevated',
  showProgress = true,
  tasks,
  onTaskChange,
  motion,
  haptics = true,
  className,
  style,
  testID,
}: OnboardingChecklistProps) {
  const completed = tasks.filter((task) => task.completed).length;
  const glass = useThemeSurface('card', 'rounded-card', appearance === 'elevated');
  return (
    <View
      className={cn(
        'relative p-6',
        appearance === 'elevated' && 'rounded-card shadow-card',
        appearance === 'elevated' && !glass && 'bg-card',
        className,
      )}
      style={style}
      testID={testID}
    >
      {glass}
      <View className="gap-3">
        <Text accessibilityRole="header" className="font-semibold text-title-3">
          {title}
        </Text>
        {showProgress ? (
          <Progress
            label={`${completed} of ${tasks.length} setup steps complete`}
            value={tasks.length ? completed / tasks.length : 1}
            motion={motion}
          />
        ) : null}
        <Text className="text-footnote text-muted-foreground">
          {completed} / {tasks.length}
        </Text>
        {tasks.map((task) => (
          <Checkbox
            key={task.id}
            label={task.label}
            accessibilityHint={task.description}
            value={task.completed}
            disabled={task.disabled || (!onTaskChange && !task.onPress)}
            motion={motion}
            haptics={haptics}
            onValueChange={(next) => {
              if (onTaskChange) onTaskChange(task.id, next);
              else task.onPress?.();
            }}
            testID={testID ? `${testID}-${task.id}` : undefined}
          >
            {task.description ? (
              <View className="flex-shrink gap-1">
                <Text
                  className={
                    task.completed ? 'text-muted-foreground line-through' : 'text-foreground'
                  }
                >
                  {task.label}
                </Text>
                <Text className="text-footnote text-muted-foreground">{task.description}</Text>
              </View>
            ) : undefined}
          </Checkbox>
        ))}
      </View>
    </View>
  );
}
