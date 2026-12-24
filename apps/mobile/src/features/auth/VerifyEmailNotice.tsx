import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Notice, type NoticeTone } from '../../ui';
import { useServices } from '../session/services';

type Feedback = 'resent' | 'stillPending' | 'failed';
type Busy = 'resend' | 'refresh';

const FEEDBACK_TONE: Record<Feedback, NoticeTone> = {
  resent: 'success',
  stillPending: 'info',
  failed: 'danger',
};

export interface VerifyEmailNoticeProps {
  /** Por qué hay que confirmar el email: el aviso persistente o la acción que lo exige. */
  children: string;
  testID?: string;
  actionsTestID?: string;
}

/**
 * Aviso de «confirma tu email» con sus dos acciones: reenviar el enlace y volver a comprobar la
 * verificación. Lo comparten el banner persistente y los mensajes de publicar y de dar me gusta.
 */
export function VerifyEmailNotice({
  children,
  testID,
  actionsTestID,
}: Readonly<VerifyEmailNoticeProps>) {
  const { t } = useTranslation();
  const { auth } = useServices();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState<Busy | null>(null);

  const run = async (kind: Busy, action: () => Promise<void>, success: Feedback) => {
    setBusy(kind);
    try {
      await action();
      setFeedback(success);
    } catch {
      setFeedback('failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Notice
      {...(testID ? { testID } : {})}
      {...(actionsTestID ? { actionsTestID } : {})}
      tone={feedback ? FEEDBACK_TONE[feedback] : 'warning'}
      detail={feedback ? t(`auth.verify.${feedback}`) : undefined}
      actions={[
        {
          label: t('auth.verify.resend'),
          loading: busy === 'resend',
          disabled: busy === 'refresh',
          onPress: () => {
            run('resend', () => auth.resendVerificationEmail(), 'resent').catch(() => undefined);
          },
        },
        {
          label: t('auth.verify.refresh'),
          loading: busy === 'refresh',
          disabled: busy === 'resend',
          onPress: () => {
            run('refresh', () => auth.refreshUser(), 'stillPending').catch(() => undefined);
          },
        },
      ]}
    >
      {children}
    </Notice>
  );
}
