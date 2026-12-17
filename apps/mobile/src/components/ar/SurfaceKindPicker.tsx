import { View } from 'react-native';
import type { SurfaceKind } from '../../ar/roomScan';
import PickerSheet, { PickerOption, pickerStyles } from './PickerSheet';

type SurfaceKindPickerProps = {
  visible: boolean;
  onSelect: (kind: SurfaceKind) => void;
  onBack: () => void;
};

const SurfaceKindPicker = ({ visible, onSelect, onBack }: SurfaceKindPickerProps) => {
  return (
    <PickerSheet
      visible={visible}
      title="Which surface?"
      backLabel="Back to camera modes"
      onBack={onBack}
    >
      <View style={pickerStyles.options}>
        <PickerOption
          label="Floor"
          description="Flooring, parquet and tiles"
          accessibilityLabel="Choose a floor finish"
          onPress={() => onSelect('floor')}
        />
        <PickerOption
          label="Wall"
          description="Wallpaper, plaster and panels"
          accessibilityLabel="Choose a wall finish"
          onPress={() => onSelect('wall')}
        />
      </View>
    </PickerSheet>
  );
};

export default SurfaceKindPicker;
