import { Modal, ModalProps } from 'react-native';
import { useBackClose } from '@/hooks/useBackClose';

/**
 * Modal qui se ferme avec le bouton retour d'Android, y compris dans la
 * version web, au lieu de quitter l'application.
 */
export function AppModal(props: ModalProps) {
  const visible = props.visible ?? true;
  useBackClose(visible && Boolean(props.onRequestClose), () => props.onRequestClose?.({} as any));
  return <Modal {...props} />;
}
