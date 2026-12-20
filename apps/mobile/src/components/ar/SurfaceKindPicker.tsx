import { View } from 'react-native';
import type { SurfaceKind } from '../../ar/roomScan';
import { useI18n } from '../../i18n/I18nProvider';
import PickerSheet, { PickerOption, pickerStyles } from './PickerSheet';

type SurfaceKindPickerProps = {
  visible: boolean;
  onSelect: (kind: SurfaceKind) => void;
  onBack: () => void;
};

const SurfaceKindPicker = ({ visible, onSelect, onBack }: SurfaceKindPickerProps) => {
  const { t } = useI18n();

  return (
    <PickerSheet
      visible={visible}
      title={t('surfaceKind.title')}
      backLabel={t('surfaceKind.back')}
      onBack={onBack}
    >
      <View style={pickerStyles.options}>
        <PickerOption
          label={t('surfaceKind.floor')}
          description={t('surfaceKind.floorDescription')}
          accessibilityLabel={t('surfaceKind.floorA11y')}
          onPress={() => onSelect('floor')}
        />
        <PickerOption
          label={t('surfaceKind.wall')}
          description={t('surfaceKind.wallDescription')}
          accessibilityLabel={t('surfaceKind.wallA11y')}
          onPress={() => onSelect('wall')}
        />
      </View>
    </PickerSheet>
  );
};

export default SurfaceKindPicker;
