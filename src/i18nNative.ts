// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Makes the system dialogs (Alert) follow the UI language: every title, message and button text goes through t().
import { Alert, AlertButton } from 'react-native';
import { t } from './i18n';

let done = false;
export function patchAlert() {
  if (done) return;
  done = true;
  const raw = Alert.alert.bind(Alert);
  Alert.alert = (title: string, message?: string, buttons?: AlertButton[], options?: Parameters<typeof Alert.alert>[3]) =>
    raw(t(title), message == null ? message : t(message), buttons?.map((b) => (b.text ? { ...b, text: t(b.text) } : b)), options);
}
