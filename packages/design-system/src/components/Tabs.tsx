import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, FONT_WEIGHT } from '../theme';

interface TabProps {
  label: string;
  index: number;
  activeIndex: number;
  onPress: (index: number) => void;
}

interface TabsProps {
  tabs: { label: string }[];
  /** One child per tab, in the same order as `tabs`. */
  children: React.ReactNode;
}

const Tab: React.FC<TabProps> = ({ label, index, activeIndex, onPress }) => {
  const isActive = index === activeIndex;

  return (
    <TouchableOpacity
      style={[styles.tab, isActive && styles.tabActive]}
      onPress={() => onPress(index)}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
    >
      <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const Tabs: React.FC<TabsProps> = ({ tabs, children }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const panels = React.Children.toArray(children);

  return (
    <View style={styles.container}>
      <View style={styles.tabsContainer}>
        {tabs.map((tab, index) => (
          <Tab
            key={tab.label}
            label={tab.label}
            index={index}
            activeIndex={activeIndex}
            onPress={setActiveIndex}
          />
        ))}
      </View>
      <View style={styles.contentContainer}>{panels[activeIndex]}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
  },
  tab: {
    flex: 1,
    paddingVertical: SPACING.sm,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: COLORS.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: FONT_WEIGHT.bold,
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.primary,
  },
  contentContainer: {
    flex: 1,
    padding: SPACING.lg,
  },
});

export default Tabs;
