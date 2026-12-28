<script setup>
/**
 * DateRangePicker — compact single-row component
 * Props:  start (datetime-local string), end (datetime-local string)
 * Emits:  update:start, update:end
 * Layout: [Başlangıç] + [Süre N] [Gün/Ay/Yıl] = [Bitiş]
 */
import { ref, watch } from 'vue';
import { addDateDuration, dateDuration } from '../../lib/dateTime';

const props = defineProps({
  start: { type: String, default: '' },
  end:   { type: String, default: '' },
});
const emit = defineEmits(['update:start', 'update:end']);

const localStart = ref('');
const durValue   = ref(10);
const durUnit    = ref('days');
const localEnd   = ref('');

// Recalculate end date from start + duration
function calcEnd() {
  const end = addDateDuration(localStart.value, durValue.value, durUnit.value);
  if (!end) return;
  localEnd.value = end;
  emit('update:end', end);
}

function onStartChange() {
  emit('update:start', localStart.value);
  calcEnd();
}

function onDurChange() {
  const n = Number(durValue.value);
  if (n <= 0 || isNaN(n)) return;
  calcEnd();
}

// Kayıt yüklemek kullanıcı değişikliği değildir: hiçbir tarih güncellemesi yayınlama.
watch(() => [props.start, props.end], ([start, end]) => {
  if (start === localStart.value && end === localEnd.value) return;
  localStart.value = start;
  localEnd.value = end;
  const duration = dateDuration(start, end);
  durValue.value = duration?.value ?? 10;
  durUnit.value = duration?.unit ?? 'days';
}, { immediate: true });
</script>

<template>
  <div class="drp-row">
    <div class="drp-field">
      <label class="eisa-field-label">Başlangıç *</label>
      <input
        v-model="localStart"
        type="datetime-local"
        class="eisa-field"
        @change="onStartChange"
      />
    </div>

    <span class="drp-sep">+</span>

    <div class="drp-field drp-dur">
      <label class="eisa-field-label">Süre *</label>
      <div class="drp-dur-row">
        <input
          v-model.number="durValue"
          type="number"
          :min="durUnit === 'days' ? 0.000001 : 1"
          :step="durUnit === 'days' ? 'any' : 1"
          class="eisa-field"
          @input="onDurChange"
        />
        <select v-model="durUnit" class="eisa-field" @change="onDurChange">
          <option value="days">Gün</option>
          <option value="months">Ay</option>
          <option value="years">Yıl</option>
        </select>
      </div>
    </div>

    <span class="drp-sep">=</span>

    <div class="drp-field">
      <label class="eisa-field-label">Bitiş (otomatik)</label>
      <input
        :value="localEnd"
        type="datetime-local"
        class="eisa-field drp-end"
        readonly
        tabindex="-1"
      />
    </div>
  </div>
</template>

<style scoped>
.drp-row {
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.drp-field {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 160px;
}
.drp-dur { flex: 0 0 auto; min-width: 200px; }
.drp-dur-row { display: flex; gap: 0.35rem; }
.drp-dur-row input  { flex: 1; min-width: 60px; }
.drp-dur-row select { flex: 0 0 80px; }
.drp-sep {
  padding-bottom: 0.5rem;
  font-size: 1.1rem;
  font-weight: 700;
  color: #94a3b8;
  flex-shrink: 0;
}
.drp-end { background: #f8fafc; color: #475569; cursor: default; }
</style>
