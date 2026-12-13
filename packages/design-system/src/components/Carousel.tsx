import React, { useState, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../theme';

interface CarouselProps {
  items: { id: string; content: string }[];
}

const Carousel: React.FC<CarouselProps> = ({ items }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
    scrollViewRef.current?.scrollTo({
      x: index * 300,
      y: 0,
      animated: true,
    });
  };

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollViewContainer}
      >
        {items.map((item, index) => (
          <View
            key={item.id}
            style={[
              styles.slideContainer,
              {
                width: 300,
              },
            ]}
          >
            <Text style={styles.slideText}>{item.content}>
            </Text>
          </View>
        ))}
      </ScrollView>
      
      <View style={styles.indicatorsContainer}>
        {items.map((_, index) => (
          <TouchableOpacity
            key={index}
            style={[
              styles.indicator,
              {
                backgroundColor:
                  index === currentIndex ? COLORS.primary : COLORS.surfaceBorder,
              },
            ]}
            onPress={> goToSlide(index)}
          >
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    marginTop: SPACING.lg,
  },
  scrollViewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slideContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.default,
    backgroundColor: COLORS.surface,
  },
  slideText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontFamily: 'SystemBold',
  },
  indicatorsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: SPACING.xs,
  },
});

export default Carousel;