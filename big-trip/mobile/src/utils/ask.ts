import { Alert } from 'react-native';

/** A question before something that cannot be undone. */
export const ask = (title: string, text: string, yes: string, harsh = false) => new Promise<boolean>((done) =>
  Alert.alert(title, text, [{ text: 'לא עכשיו', style: 'cancel', onPress: () => done(false) }, { text: yes, style: harsh ? 'destructive' : 'default', onPress: () => done(true) }], { cancelable: true, onDismiss: () => done(false) }));
export const tell = (title: string, text = '') => Alert.alert(title, text, [{ text: 'הבנתי' }]);
