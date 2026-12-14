import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, FONT_WEIGHT } from '../theme';
import Modal from './Modal';
import { ModalFooter, type ModalFooterButton } from './ModalWithFooter';

interface ModalWithHeaderProps {
  isVisible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footerButtons?: ModalFooterButton[];
}

const ModalWithHeader: React.FC<ModalWithHeaderProps> = ({
  isVisible,
  onClose,
  title,
  children,
  footerButtons = [],
}) => {
  return (
    <Modal isVisible={isVisible} onClose={onClose} showCloseButton={false}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
          <Text style={styles.closeButtonText}>Close</Text>
        </TouchableOpacity>
      </View>
      <View>{children}</View>
      {footerButtons.length > 0 && <ModalFooter buttons={footerButtons} />}
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: FONT_WEIGHT.bold,
  },
  closeButton: {
    padding: SPACING.xs,
  },
  closeButtonText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: FONT_WEIGHT.bold,
  },
});

export default ModalWithHeader;
