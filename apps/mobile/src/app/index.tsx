import { useRouter } from 'expo-router';
import HomeScreen from '../screens/HomeScreen';

export default function HomeRoute() {
  const router = useRouter();

  return (
    <HomeScreen
      onStartScan={() => router.push('/ar')}
      onOpenCart={() => router.push('/cart')}
    />
  );
}
