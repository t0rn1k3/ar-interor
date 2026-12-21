import { View } from 'react-native';
import type { WallFinish } from '../../data/surfaceProducts';
import { useI18n } from '../../i18n/I18nProvider';
import PickerSheet, { PickerOption, pickerStyles } from './PickerSheet';

type WallFinishPickerProps = {
  visible: boolean;
  onSelect: (finish: WallFinish) => void;
  onBack: () => void;
};

const WallFinishPicker = ({ visible, onSelect, onBack }: WallFinishPickerProps) => {
  const { t } = useI18n();

  return (
    <PickerSheet
      visible={visible}
      title={t('wallFinish.title')}
      backLabel={t('wallFinish.back')}
      onBack={onBack}
    >
      <View style={pickerStyles.options}>
        <PickerOption
          label={t('wallFinish.wallpaper')}
          description={t('wallFinish.wallpaperDescription')}
          accessibilityLabel={t('wallFinish.wallpaperA11y')}
          onPress={() => onSelect('wallpaper')}
        />
        <PickerOption
          label={t('wallFinish.paint')}
          description={t('wallFinish.paintDescription')}
          accessibilityLabel={t('wallFinish.paintA11y')}
          onPress={() => onSelect('paint')}
        />
      </View>
    </PickerSheet>
  );
};

export default WallFinishPicker;
