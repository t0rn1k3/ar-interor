import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SPACING, FONT_WEIGHT } from '../theme';
import Input from './Input';
import Dropdown from './Dropdown';
import Button from './Button';

interface FormProps {
  onSubmit: (data: { name: string; email: string; category: string }) => void;
}

const CATEGORY_OPTIONS = ['Interior Design', 'Furniture', 'Lighting', 'Decor'];

const Form: React.FC<FormProps> = ({ onSubmit }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('');

  const handleSubmit = () => {
    onSubmit({ name, email, category });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Name</Text>
      <Input
        value={name}
        onChangeText={setName}
        placeholder="Enter your name"
      />

      <Text style={styles.label}>Email</Text>
      <Input
        value={email}
        onChangeText={setEmail}
        placeholder="Enter your email"
      />

      <View style={styles.dropdownField}>
        <Dropdown
          label="Category"
          placeholder="Select a category"
          options={CATEGORY_OPTIONS}
          value={category}
          onSelect={setCategory}
        />
      </View>

      <Button title="Submit" onPress={handleSubmit} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: SPACING.lg,
  },
  label: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: FONT_WEIGHT.bold,
    marginTop: SPACING.md,
    marginBottom: SPACING.xs,
  },
  // zIndex keeps the open option list above the Submit button below it.
  dropdownField: {
    marginTop: SPACING.md,
    zIndex: 1,
  },
});

export default Form;
