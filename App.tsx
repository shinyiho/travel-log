import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { BookSpread } from '@/components/BookSpread';
import type { Book } from '@/types/book';

const DEMO_BOOK: Book = {
  id: 'demo',
  title: 'Kyoto 2026',
  sheets: [
    {
      id: 's0',
      front: {
        id: 'p1',
        label: 'Page 1 · Arrival',
        color: '#f3e6cc',
        strokes: [],
        stickers: [],
      },
      back: {
        id: 'p2',
        label: 'Page 2 · Ramen',
        color: '#e8d5b3',
        strokes: [],
        stickers: [],
      },
    },
    {
      id: 's1',
      front: {
        id: 'p3',
        label: 'Page 3 · Fushimi Inari',
        color: '#f7dcc2',
        strokes: [],
        stickers: [],
      },
      back: {
        id: 'p4',
        label: 'Page 4 · Matcha',
        color: '#cfe3c4',
        strokes: [],
        stickers: [],
      },
    },
    {
      id: 's2',
      front: {
        id: 'p5',
        label: 'Page 5 · Arashiyama',
        color: '#d7c8aa',
        strokes: [],
        stickers: [],
      },
      back: {
        id: 'p6',
        label: 'Page 6 · Train home',
        color: '#e5dfcc',
        strokes: [],
        stickers: [],
      },
    },
  ],
};

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <View style={styles.container}>
        <BookSpread initialBook={DEMO_BOOK} />
        <StatusBar style="light" />
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { flex: 1, backgroundColor: '#1a1210' },
});
