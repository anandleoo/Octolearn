import { StyleSheet, View } from 'react-native';

import { radius } from '@/theme';

import { Skeleton } from '../ui/Skeleton';

/** Rows of the placeholder world, from the top: road, grass, road, grass, river… (heights in pixels). */
const BANDS = [34, 34, 34, 34, 68, 68, 34, 34, 34];

/** Home while progress loads: the header, then grey bands where the world's rows will be. */
export function HomeSkeleton() {
  return (
    <View accessibilityLabel="Ачаалж байна" accessibilityState={{ busy: true }} style={styles.fill}>
      <View style={styles.header}>
        <View style={styles.row}>
          <View style={styles.title}>
            <Skeleton width={90} height={11} />
            <Skeleton width={150} height={20} />
          </View>
          <Skeleton width={72} height={30} rounded={15} />
          <Skeleton width={80} height={30} rounded={15} />
        </View>
        <Skeleton height={6} rounded={3} />
      </View>
      <View style={styles.world}>
        {BANDS.map((height, index) => (
          <Skeleton key={index} height={height} rounded={index % 2 === 0 ? radius.sm : 0} style={styles.band} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 12, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, gap: 6 },
  world: { gap: 6, paddingTop: 8 },
  band: { opacity: 0.7 },
});
