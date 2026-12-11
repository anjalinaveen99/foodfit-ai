import React from 'react';

import {
  View,
  StyleSheet,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { C } from '@/constants/theme';

// FOODFIT AI - DECORATIVE FOOD BACKGROUND

const FOOD_PATTERN = [
  { name: 'nutrition-outline', x: 4, y: 8, size: 64, angle: -24 },
  { name: 'leaf-outline', x: 88, y: 6, size: 76, angle: 25 },
  { name: 'pizza-outline', x: 46, y: 23, size: 58, angle: -18 },
  { name: 'cafe-outline', x: 92, y: 38, size: 65, angle: 18 },
  { name: 'ice-cream-outline', x: 3, y: 48, size: 70, angle: -20 },
  { name: 'nutrition-outline', x: 67, y: 58, size: 82, angle: 30 },
  { name: 'leaf-outline', x: 7, y: 76, size: 70, angle: -30 },
  { name: 'restaurant-outline', x: 89, y: 85, size: 64, angle: 20 },
  { name: 'pizza-outline', x: 3, y: 91, size: 56, angle: 25 },
  { name: 'nutrition-outline', x: 91, y: 65, size: 58, angle: -15 },
] as const;

export default function FoodBackground({
  light = false,
}: {
  light?: boolean;
}) {
  return (
    <View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.pattern}
    >
      {FOOD_PATTERN.map((item, index) => (
        <View
          key={index}
          style={{
            position: 'absolute',
            left: `${item.x}%`,
            top: `${item.y}%`,
            transform: [
              { rotate: `${item.angle}deg` },
            ],
          }}
        >
          <Ionicons
            name={item.name}
            size={item.size}
            color={light ? C.white : C.green}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pattern: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.10,
    overflow: 'hidden',
  },
});