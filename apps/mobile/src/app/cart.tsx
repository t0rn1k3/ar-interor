import { useRouter } from 'expo-router';
import CartScreen from '../screens/CartScreen';

export default function CartRoute() {
  const router = useRouter();

  return <CartScreen onBack={() => router.back()} />;
}
