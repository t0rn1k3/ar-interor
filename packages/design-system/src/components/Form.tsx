import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Input from './Input';
import Dropdown from './Dropdown';
import Button from './Button';

interface FormProps {
  onSubmit: (data: { name: string; email: string; category: string }) => void;
}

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
      >
      </TextInput>
      
      <Text style={styles.label}>Email>
      </Text>
      <Input
        value={email}
        onChangeText={setEmail}
        placeholder="Enter your email"
      >
      </TextInput>
      
      <Text style={styles.label}>Category>
      </Text>
      <Dropdown
        label="Select a category"
        options={['Interior Design', 'Furniture', 'Lighting', 'Decor']}
        onSelect={setCategory}
      >
      </View>
      <Button
        title="Submit"
        onPress={handleSubmit}
      >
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
    fontFamily: 'SystemBold',
    marginBottom: SPACING.xs,
  },
});

export default Form;