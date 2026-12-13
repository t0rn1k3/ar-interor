import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../theme';

interface TabProps {
  label: string;
  index: number;
  activeIndex: number;
  onPress: (index: number) => void;
}

interface TabsProps {
  tabs: { label: string }[];
  children: React.ReactNode[];
}

const Tab: React.FC<TabProps> = ({ label, index, activeIndex, onPress }) => {
  return (
    <TouchableOpacity
      style={[
        styles.tab,
        {
          backgroundColor:
            index === activeIndex ? COLORS.surface : COLORS.surface,
          borderBottomWidth:
            index === activeIndex ? 2 : 0,
          borderBottomColor:
            index === activeIndex ? COLORS.primary : 'transparent',
        },
      ]}
      onPress={> onPress(index)}
    >
      <Text style={[
        styles.tabText,
        {
          color:
            index === activeIndex ? COLORS.primary : COLORS.textSecondary,
        },
      ]}>{label}>
      </Text>
    </TouchableOpacity>
  );
};

const Tabs: React.FC<TabsProps> = ({ tabs, children }) => {
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <View style={styles.container}>
      <View style={styles.tabsContainer}>
        {tabs.map((tab, index) => (
          <Tab
            key={index}
            label={tab.label}
            index={index}
            activeIndex={activeIndex}
            onPress={setActiveIndex}
          >
          </Tab>
        ))}
      </View>
      <View style={styles.contentContainer}>
        {children[activeIndex]}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
    paddingBottom: SPACING.xs,
  },
  tab: {
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.default,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabText: {
    fontSize: 14,
    fontFamily: 'SystemBold',
  },
  contentContainer: {
    flex: 1,
    padding: SPACING.lg,
  },
});

export default Tabs;