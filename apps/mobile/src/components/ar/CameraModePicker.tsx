import { View } from 'react-native';
import PickerSheet, { PickerOption, pickerStyles } from './PickerSheet';

export type CameraLaunchMode = 'furniture' | 'surfaces' | 'aiDesign';

type CameraModePickerProps = {
  visible: boolean;
  onSelect: (mode: CameraLaunchMode) => void;
  onBack: () => void;
};

const CameraModePicker = ({ visible, onSelect, onBack }: CameraModePickerProps) => {
  return (
    <PickerSheet
      visible={visible}
      title="What would you like to do?"
      backLabel="Close the camera"
      onBack={onBack}
    >
      <View style={pickerStyles.options}>
        <PickerOption
          label="Furniture"
          description="Place 3D furniture in your room"
          accessibilityLabel="Place 3D furniture"
          onPress={() => onSelect('furniture')}
        />
        <PickerOption
          label="Surfaces"
          description="Try flooring and wall finishes"
          accessibilityLabel="Apply wallpaper and flooring"
          onPress={() => onSelect('surfaces')}
        />
        <PickerOption
          label="AI Design"
          description="Restyle the whole room with AI"
          accessibilityLabel="Open AI redesign"
          onPress={() => onSelect('aiDesign')}
        />
      </View>
    </PickerSheet>
  );
};

export default CameraModePicker;
