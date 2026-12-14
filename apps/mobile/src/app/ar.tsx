import { useRouter } from 'expo-router';
import ARStudioScreen from '../screens/ARStudioScreen';

export default function ARStudioRoute() {
  const router = useRouter();

  return (
    <ARStudioScreen
      onBack={() => router.back()}
      onOpenCart={() => router.push('/cart')}
      onOpenAIRedesign={() => router.push('/ai-designer')}
    />
  );
}
