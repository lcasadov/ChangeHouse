import { useTheme } from '@changehouse/ui';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from './AuthProvider';
import { VerifyEmailNotice } from './VerifyEmailNotice';

/**
 * Aviso persistente para quien se registró con email y aún no lo ha verificado: permite reenviar el
 * enlace y comprobar la verificación sin salir de la app. No bloquea el uso de la app.
 */
export function VerifyEmailBanner() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { user } = useAuth();

  if (!user?.hasPassword || user.emailVerified) return null;

  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: theme.color.bg }}>
      <View style={{ paddingHorizontal: theme.space[3], paddingTop: theme.space[2] }}>
        <VerifyEmailNotice testID="verify-email-banner" actionsTestID="verify-email-actions">
          {t('auth.verify.banner')}
        </VerifyEmailNotice>
      </View>
    </SafeAreaView>
  );
}
