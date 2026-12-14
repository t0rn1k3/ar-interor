import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { COLORS, SPACING, RADIUS, FONT_WEIGHT } from '../theme';

const SLIDE_WIDTH = 300;

interface CarouselProps {
  items: { id: string; content: string }[];
}

const Carousel: React.FC<CarouselProps> = ({ items }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollViewRef = useRef<ScrollViewInstance>(null);

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
    scrollViewRef.current?.scrollTo({
      x: index * SLIDE_WIDTH,
      y: 0,
      animated: true,
    });
  };

  // Keep the indicator dots in sync when the user swipes instead of tapping.
  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / SLIDE_WIDTH);
    setCurrentIndex(Math.max(Math.min(index, items.length - 1), 0));
  };

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={SLIDE_WIDTH}
        decelerationRate="fast"
        onMomentumScrollEnd={handleScrollEnd}
        contentContainerStyle={styles.scrollViewContainer}
      >
        {items.map((item) => (
          <View key={item.id} style={styles.slideContainer}>
            <Text style={styles.slideText}>{item.content}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.indicatorsContainer}>
        {items.map((item, index) => (
          <TouchableOpacity
            key={item.id}
            style={[
              styles.indicator,
              {
                backgroundColor:
                  index === currentIndex ? COLORS.primary : COLORS.surfaceBorder,
              },
            ]}
            onPress={() => goToSlide(index)}
          />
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
    width: SLIDE_WIDTH,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.default,
    backgroundColor: COLORS.surface,
  },
  slideText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: FONT_WEIGHT.bold,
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
