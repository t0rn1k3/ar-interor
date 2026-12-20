import { View } from 'react-native';
import { useI18n } from '../../i18n/I18nProvider';
import PickerSheet, { PickerOption, pickerStyles } from './PickerSheet';

export type CameraLaunchMode = 'furniture' | 'surfaces' | 'aiDesign';

type CameraModePickerProps = {
  visible: boolean;
  onSelect: (mode: CameraLaunchMode) => void;
  onBack: () => void;
};

const CameraModePicker = ({ visible, onSelect, onBack }: CameraModePickerProps) => {
  const { t } = useI18n();

  return (
    <PickerSheet
      visible={visible}
      title={t('cameraMode.title')}
      backLabel={t('cameraMode.close')}
      onBack={onBack}
    >
      <View style={pickerStyles.options}>
        <PickerOption
          label={t('cameraMode.furniture')}
          description={t('cameraMode.furnitureDescription')}
          accessibilityLabel={t('cameraMode.furnitureA11y')}
          onPress={() => onSelect('furniture')}
        />
        <PickerOption
          label={t('cameraMode.surfaces')}
          description={t('cameraMode.surfacesDescription')}
          accessibilityLabel={t('cameraMode.surfacesA11y')}
          onPress={() => onSelect('surfaces')}
        />
        <PickerOption
          label={t('cameraMode.aiDesign')}
          description={t('cameraMode.aiDesignDescription')}
          accessibilityLabel={t('cameraMode.aiDesignA11y')}
          onPress={() => onSelect('aiDesign')}
        />
      </View>
    </PickerSheet>
  );
};

export default CameraModePicker;
