import * as Haptics from 'expo-haptics';
import type { Judgment } from '../engine/types';

export async function hapticJudgment(judgment: Judgment): Promise<void> {
  try {
    if (judgment === 'parfait') await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else if (judgment === 'super') await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    else if (judgment === 'good') await Haptics.selectionAsync();
    else await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Le web et certains simulateurs n'ont pas de retour haptique.
  }
}
