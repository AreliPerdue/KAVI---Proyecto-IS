import { ColorVisionSettings } from '@/components/color-vision/color-vision-settings';
import { ModalHeader } from '@/components/modal-header';
import { Screen } from '@/components/ui';
import { useT } from '@/i18n';

/** Colores para daltonismo (spec 05, RF-T12 – RF-T17; T387): se abre desde Perfil → Presentación. */
export default function ColorVisionScreen() {
  const tx = useT();
  return (
    <Screen modal scroll maxWidth={640}>
      <ModalHeader back title={tx.profile.colorVision.title} />
      <ColorVisionSettings />
    </Screen>
  );
}
