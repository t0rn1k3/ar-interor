import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { SurfaceKind, SurfaceSize } from '../../ar/roomScan';
import { useI18n } from '../../i18n/I18nProvider';
import { theme } from '../../theme/theme';
import type { ARSupport } from './RoomScanView';

export type SaveScanState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'saved'; roomName: string }
  | { status: 'error'; message: string };

/** Where the figures come from: planes found this session, a video measurement, or a saved scan. */
export type AreaSource = 'live' | 'video' | 'saved';

type RoomScanPanelProps = {
  support: ARSupport;
  kind: SurfaceKind | null;
  /** The surface in view: the largest plane, or the floor / largest wall from video. */
  focus: SurfaceSize | null;
  /** All counted surfaces of `kind` together. */
  totalSqm: number | null;
  source: AreaSource | null;
  /** True while a recorded video is uploading or being measured. */
  measuring: boolean;
  saveState: SaveScanState;
  onSave: () => void;
  /** Reopens the floor / wall pop-up. */
  onChangeKind: () => void;
  /** Reopens the product pop-up for the current kind. */
  onChangeProduct: () => void;
  /**
   * Switches between the surface preview (wall / floor outline) and video measuring,
   * when plane detection is unavailable.
   */
  surfacePreview: { active: boolean; onToggle: () => void } | null;
};

const formatArea = (value: number | null): string => (value === null ? '–' : `${value.toFixed(1)} m²`);

const formatSize = (size: SurfaceSize): string =>
  `${size.width.toFixed(1)} m × ${size.height.toFixed(1)} m · ${size.areaSqm.toFixed(1)} m²`;

const RoomScanPanel = ({
  support,
  kind,
  focus,
  totalSqm,
  source,
  measuring,
  saveState,
  onSave,
  onChangeKind,
  onChangeProduct,
  surfacePreview,
}: RoomScanPanelProps) => {
  const { t, te } = useI18n();
  const saving = saveState.status === 'saving';
  const live = source === 'live';
  const canSave =
    !saving &&
    !measuring &&
    ((support === 'supported' && live) || (source === 'video' && saveState.status !== 'saved'));
  const label =
    kind === 'floor'
      ? { one: t('scanPanel.floor'), all: t('scanPanel.allFloor') }
      : kind === 'wall'
        ? { one: t('scanPanel.wall'), all: t('scanPanel.allWalls') }
        : { one: t('scanPanel.surface'), all: t('scanPanel.allSurfaces') };
  // A lone plane's total is its own area, so only show the total once it adds something.
  const showTotal = focus !== null && totalSqm !== null && totalSqm - focus.areaSqm >= 0.05;

  let status: string;
  if (support === 'checking') {
    status = t('scanPanel.checking');
  } else if (saveState.status === 'error') {
    status = te(saveState.message);
  } else if (saveState.status === 'saved') {
    status = t('scanPanel.savedAs', { name: saveState.roomName });
  } else if (surfacePreview?.active === true) {
    status = kind === 'floor' ? t('scanPanel.floorPreviewHint') : t('scanPanel.previewHint');
  } else if (support === 'unsupported') {
    status =
      source === 'video'
        ? measuring
          ? t('scanPanel.measuringNew')
          : t('scanPanel.videoApprox')
        : t('scanPanel.noPlanes');
  } else if (live) {
    status = t('scanPanel.keepMoving');
  } else if (source === 'video') {
    status = t('scanPanel.usingVideo');
  } else if (source === 'saved') {
    status = t('scanPanel.usingSaved');
  } else {
    status = t('scanPanel.pointFloor');
  }

  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <View style={styles.figures}>
          <Text style={styles.figure}>
            {focus === null ? `${label.all} ${formatArea(totalSqm)}` : `${label.one} ${formatSize(focus)}`}
          </Text>
          {showTotal ? (
            <Text style={styles.total}>
              {label.all} {formatArea(totalSqm)}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={[styles.save, !canSave && styles.saveDisabled]}
          onPress={onSave}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave, busy: saving }}
          accessibilityLabel={t('scanPanel.saveScanA11y')}
        >
          {saving ? (
            <ActivityIndicator color={theme.surface} size="small" />
          ) : (
            <Text style={styles.saveText}>{t('scanPanel.saveScan')}</Text>
          )}
        </TouchableOpacity>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.action}
          onPress={onChangeKind}
          accessibilityRole="button"
          accessibilityLabel={t('scanPanel.switchKindA11y')}
        >
          <Text style={styles.actionText}>{t('scanPanel.switchKind')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.action}
          onPress={onChangeProduct}
          accessibilityRole="button"
          accessibilityLabel={t('scanPanel.changeProduct')}
        >
          <Text style={styles.actionText}>{t('scanPanel.changeProduct')}</Text>
        </TouchableOpacity>
        {surfacePreview !== null ? (
          <TouchableOpacity
            style={styles.action}
            onPress={surfacePreview.onToggle}
            accessibilityRole="button"
            accessibilityLabel={
              surfacePreview.active
                ? t('scanPanel.measureA11y')
                : kind === 'floor'
                  ? t('scanPanel.floorPreviewA11y')
                  : t('scanPanel.previewA11y')
            }
          >
            <Text style={styles.actionText}>
              {surfacePreview.active ? t('scanPanel.measure') : t('scanPanel.preview')}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <Text style={[styles.status, saveState.status === 'error' && styles.statusError]}>{status}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    backgroundColor: 'rgba(248, 247, 244, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  figures: {
    flex: 1,
    gap: 2,
  },
  figure: {
    color: theme.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  total: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  save: {
    alignItems: 'center',
    backgroundColor: theme.primary,
    borderRadius: 12,
    minWidth: 96,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  saveDisabled: {
    opacity: 0.45,
  },
  saveText: {
    color: theme.surface,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  action: {
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  actionText: {
    color: theme.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  status: {
    color: theme.textSecondary,
    fontSize: 12,
    marginTop: 6,
  },
  statusError: {
    color: theme.textPrimary,
    fontWeight: '600',
  },
});

export default RoomScanPanel;
