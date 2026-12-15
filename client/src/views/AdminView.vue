<script setup>
import { ref, onMounted, onBeforeUnmount, watch, computed } from "vue";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  ImagePlus,
  FileSpreadsheet,
  Download,
  Upload,
} from "lucide-vue-next";
import api from "../api";
const clubs = ref([]),
  categories = ref([]),
  modal = ref(false),
  editing = ref(null),
  error = ref(""),
  busy = ref(false),
  imageFile = ref(null),
  preview = ref("");
const importFile = ref(null),
  importing = ref(false),
  importResult = ref(null);
const blank = () => ({
  title: "",
  description: "",
  address: "",
  city: "Хабаровск",
  ageFrom: 5,
  ageTo: 14,
  price: 2000,
  teacher: "",
  level: "",
  program: "",
  categoryId: "",
  phone: "",
  latitude: "",
  longitude: "",
  interests: "",
});
const form = ref(blank());
const filters = ref({
  name: "",
  direction: "",
  age: "",
  minPrice: "",
  maxPrice: "",
});
const exporting = ref("");
let previewObjectUrl = null;
const activeTab = ref("clubs");
const applications = ref([]);
const statusOptions = [
  { value: "pending", label: "В обработке" },
  { value: "confirmed", label: "Принято" },
  { value: "rejected", label: "Отклонён" },
];
const filteredClubs = computed(() =>
  clubs.value.filter((c) => {
    const f = filters.value;
    const title = (c.title || "").toLocaleLowerCase("ru");
    const nameOk = !f.name || title.includes(f.name.toLocaleLowerCase("ru"));
    const directionOk =
      !f.direction || String(c.categoryId) === String(f.direction);
    const ageOk =
      !f.age ||
      (Number(c.ageFrom) <= Number(f.age) && Number(c.ageTo) >= Number(f.age));
    const price = Number(c.price);
    const minOk = f.minPrice === "" || price >= Number(f.minPrice);
    const maxOk = f.maxPrice === "" || price <= Number(f.maxPrice);
    return nameOk && directionOk && ageOk && minOk && maxOk;
  }),
);
async function load() {
  const [c, k] = await Promise.all([
    api.get("/clubs"),
    api.get("/clubs/meta/categories"),
  ]);
  clubs.value = c.data;
  categories.value = k.data;
  if (!form.value.categoryId && k.data[0]) form.value.categoryId = k.data[0].id;
}
async function loadApplications() {
  const r = await api.get("/enrollments/admin/all");
  applications.value = r.data;
}
onMounted(() =>
  load().catch(() => (error.value = "Не удалось загрузить кружки")),
);
async function changeStatus(row, status) {
  try {
    const r = await api.patch(`/enrollments/admin/${row.id}/status`, {
      status,
    });
    row.status = r.data.status;
  } catch (e) {
    error.value = e.response?.data?.message || "Не удалось изменить статус";
  }
}
function statusLabel(status) {
  return statusOptions.find((x) => x.value === status)?.label || status;
}
function open(club = null) {
  error.value = "";
  editing.value = club;
  form.value = club
    ? {
        ...club,
        categoryId: club.categoryId,
        latitude: club.latitude ?? "",
        longitude: club.longitude ?? "",
        interests: (club.interests || []).join(", "),
      }
    : { ...blank(), categoryId: categories.value[0]?.id || "" };
  imageFile.value = null;
  preview.value = club?.image || "";
  modal.value = true;
}
function chooseImage(event) {
  const file = event.target.files?.[0];
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
  preview.value = editing.value?.image || "";
  imageFile.value = null;
  if (!file) {
    preview.value = editing.value?.image ? editing.value.image : "";
    return;
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    error.value = "Выберите изображение JPG, PNG или WEBP";
    event.target.value = "";
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    error.value = "Размер изображения не должен превышать 5 МБ";
    event.target.value = "";
    return;
  }
  imageFile.value = file;
  previewObjectUrl = URL.createObjectURL(file);
  preview.value = previewObjectUrl;
  error.value = "";
}
async function save() {
  error.value = "";
  if (Number(form.value.ageFrom) > Number(form.value.ageTo)) {
    error.value = "Минимальный возраст не может быть больше максимального";
    return;
  }
  if (!form.value.categoryId) {
    error.value = "Выберите направление";
    return;
  }
  const data = new FormData();
  for (const [key, value] of Object.entries(form.value)) {
    if (
      [
        "id",
        "image",
        "category",
        "createdAt",
        "updatedAt",
        "Groups",
        "Reviews",
      ].includes(key)
    )
      continue;
    data.append(key, value ?? "");
  }
  if (imageFile.value) data.append("image", imageFile.value);
  busy.value = true;
  try {
    if (editing.value) await api.put(`/clubs/${editing.value.id}`, data);
    else await api.post("/clubs", data);
    modal.value = false;
    await load();
  } catch (e) {
    error.value = e.response?.data?.message || "Не удалось сохранить кружок";
  } finally {
    busy.value = false;
  }
}

async function downloadImportTemplate() {
  error.value = "";
  try {
    const response = await api.get("/clubs/import/template", {
      responseType: "blob",
    });
    const url = URL.createObjectURL(new Blob([response.data]));
    const a = document.createElement("a");
    a.href = url;
    a.download = "kidsconnect-import-template.xlsx";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    error.value =
      e.response?.data?.message || "Не удалось скачать шаблон импорта";
  }
}
function selectImportFile(event) {
  importFile.value = event.target.files?.[0] || null;
  importResult.value = null;
}
async function importClubs() {
  if (!importFile.value) {
    error.value = "Сначала выберите Excel-файл";
    return;
  }
  const data = new FormData();
  data.append("file", importFile.value);
  importing.value = true;
  error.value = "";
  importResult.value = null;
  try {
    const response = await api.post("/clubs/import", data);
    importResult.value = response.data;
    importFile.value = null;
    const input = document.getElementById("clubs-import-file");
    if (input) input.value = "";
    await load();
  } catch (e) {
    importResult.value = e.response?.data?.errors
      ? {
          imported: 0,
          skipped: e.response.data.skipped ?? e.response.data.errors.length,
          errors: e.response.data.errors,
        }
      : null;
    error.value =
      e.response?.data?.message || "Не удалось импортировать кружки";
  } finally {
    importing.value = false;
  }
}

async function exportClubs(format) {
  exporting.value = format;
  error.value = "";
  try {
    const params = Object.fromEntries(
      Object.entries(filters.value).filter(([, v]) => v !== ""),
    );
    const response = await api.get(`/clubs/export/${format}`, {
      params,
      responseType: "blob",
    });
    const blob = new Blob([response.data], {
      type: response.headers["content-type"] || "application/octet-stream",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kidsconnect-clubs.${format === "excel" ? "xlsx" : format === "word" ? "docx" : format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    error.value =
      "Не удалось экспортировать кружки. Проверьте подключение и повторите попытку.";
  } finally {
    exporting.value = "";
  }
}
async function remove(club) {
  if (confirm(`Удалить кружок «${club.title}»?`)) {
    try {
      await api.delete(`/clubs/${club.id}`);
      await load();
    } catch (e) {
      error.value = e.response?.data?.message || "Не удалось удалить кружок";
    }
  }
}
watch(modal, (value) => {
  if (!value) {
    imageFile.value = null;
    preview.value = "";
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }
  }
});
onBeforeUnmount(() => {
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
});
</script>
<template>
  <div class="page-shell admin-page">
    <p class="eyebrow">УПРАВЛЕНИЕ ПЛАТФОРМОЙ</p>
    <div class="admin-heading">
      <div>
        <h1>Управление</h1>
        <p class="subheading">Каталог кружков и заявки на занятия</p>
      </div>
      <button v-if="activeTab === 'clubs'" class="button" @click="open()">
        <Plus :size="16" /> Добавить кружок
      </button>
    </div>
    <div class="admin-tabs">
      <button
        :class="{ active: activeTab === 'clubs' }"
        @click="activeTab = 'clubs'"
      >
        Кружки и экспорт</button
      ><button
        :class="{ active: activeTab === 'applications' }"
        @click="
          activeTab = 'applications';
          loadApplications().catch(
            () => (error = 'Не удалось загрузить заявки'),
          );
        "
      >
        Все заявки
      </button>
    </div>
    <p v-if="error && !modal" class="error-text">{{ error }}</p>
    <template v-if="activeTab === 'clubs'"
      ><section class="content-panel import-panel">
        <div class="panel-heading">
          <div>
            <h3><FileSpreadsheet :size="17" /> ИМПОРТ КРУЖКОВ ИЗ EXCEL</h3>
            <p class="muted">
              Загрузите .xlsx, .xls или .csv. Каждая строка файла — отдельный
              кружок.
            </p>
          </div>
          <button
            class="button button-small button-secondary"
            @click="downloadImportTemplate"
          >
            <Download :size="15" /> Скачать шаблон
          </button>
        </div>
        <div class="import-controls">
          <label class="import-file-label"
            ><Upload :size="16" /><span>{{
              importFile?.name || "Выберите Excel-файл"
            }}</span
            ><input
              id="clubs-import-file"
              type="file"
              accept=".xlsx,.xls,.csv"
              @change="selectImportFile"
              hidden /></label
          ><button
            class="button button-small"
            :disabled="importing || !importFile"
            @click="importClubs"
          >
            {{ importing ? "Импортируем…" : "Импортировать кружки" }}
          </button>
        </div>
        <p v-if="importResult" class="success-message">
          Импортировано: {{ importResult.imported }}. Пропущено строк:
          {{ importResult.skipped }}.
        </p>
        <ul v-if="importResult?.errors?.length" class="import-errors">
          <li
            v-for="item in importResult.errors"
            :key="`${item.row}-${item.message}`"
          >
            Строка {{ item.row }}: {{ item.message }}
          </li>
        </ul>
        <p class="muted small-note">
          Обязательные поля: название, направление, описание, город, адрес,
          возраст от/до и цена. Направление должно совпадать с названием из
          каталога. Координаты указываются парой; интересы перечисляются через
          запятую.
        </p>
      </section>
      <section class="content-panel export-panel">
        <h3>ЭКСПОРТ КАТАЛОГА КРУЖКОВ</h3>
        <div class="export-filters">
          <label
            >Название<input
              v-model.trim="filters.name"
              placeholder="Название кружка"
          /></label>
          <label
            >Направление<select v-model="filters.direction">
              <option value="">Все направления</option>
              <option v-for="c in categories" :key="c.id" :value="c.id">
                {{ c.name }}
              </option>
            </select></label
          >
          <label
            >Возраст ребёнка<input
              v-model="filters.age"
              type="number"
              min="0"
              max="100"
              placeholder="Например, 8"
          /></label>
          <label
            >Цена от, ₽<input
              v-model="filters.minPrice"
              type="number"
              min="0"
              placeholder="0"
          /></label>
          <label
            >Цена до, ₽<input
              v-model="filters.maxPrice"
              type="number"
              min="0"
              placeholder="Без ограничения"
          /></label>
        </div>
        <div class="export-actions">
          <span class="muted"
            >Найдено кружков: {{ filteredClubs.length }}. Фильтры сразу
            обновляют список и экспорт.</span
          ><button
            class="button button-small"
            :disabled="!!exporting"
            @click="exportClubs('excel')"
          >
            {{ exporting === "excel" ? "Готовим…" : "Excel (.xlsx)" }}</button
          ><button
            class="button button-small"
            :disabled="!!exporting"
            @click="exportClubs('pdf')"
          >
            {{ exporting === "pdf" ? "Готовим…" : "PDF" }}</button
          ><button
            class="button button-small"
            :disabled="!!exporting"
            @click="exportClubs('word')"
          >
            {{ exporting === "word" ? "Готовим…" : "Word (.docx)" }}
          </button>
        </div>
      </section>
      <div class="content-panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>Фото</th>
              <th>Название</th>
              <th>Направление</th>
              <th>Возраст</th>
              <th>Цена / месяц</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in filteredClubs" :key="c.id">
              <td>
                <img
                  v-if="c.image"
                  :src="c.image"
                  class="admin-thumb"
                  :alt="c.title"
                  loading="lazy"
                  decoding="async"
                /><span v-else class="muted">Нет фото</span>
              </td>
              <td>
                <strong>{{ c.title }}</strong
                ><small>{{ c.address }}</small
                ><small>{{
                  c.latitude != null && c.longitude != null
                    ? c.latitude + ", " + c.longitude
                    : "Координаты не указаны"
                }}</small>
              </td>
              <td>{{ c.Category?.name || c.category?.name }}</td>
              <td>{{ c.ageFrom }}–{{ c.ageTo }}</td>
              <td>{{ Number(c.price).toLocaleString("ru-RU") }} ₽</td>
              <td class="table-actions">
                <button class="icon-btn" title="Редактировать" @click="open(c)">
                  <Pencil :size="16" /></button
                ><button class="icon-btn" title="Удалить" @click="remove(c)">
                  <Trash2 :size="16" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <section v-else class="content-panel applications-panel">
      <h3>ВСЕ ЗАЯВКИ НА ЗАПИСЬ</h3>
      <p v-if="!applications.length" class="muted">Заявок пока нет.</p>
      <div v-for="a in applications" :key="a.id" class="application-card">
        <div class="application-top">
          <div>
            <strong
              >Заявка №{{ a.id }} ·
              {{ a.Club?.title || "Кружок удалён" }}</strong
            >
            <p class="muted">
              Создана: {{ new Date(a.createdAt).toLocaleString("ru-RU") }}
            </p>
          </div>
          <select
            :value="a.status"
            @change="changeStatus(a, $event.target.value)"
          >
            <option
              v-for="st in statusOptions"
              :key="st.value"
              :value="st.value"
            >
              {{ st.label }}
            </option>
          </select>
        </div>
        <div class="application-details">
          <div>
            <b>Ребёнок</b>
            <p>
              {{
                [a.Child?.lastName, a.Child?.firstName, a.Child?.middleName]
                  .filter(Boolean)
                  .join(" ") ||
                a.Child?.name ||
                "—"
              }}
            </p>
            <p>Дата рождения: {{ a.Child?.birthDate || "—" }}</p>
            <p>Интересы: {{ (a.Child?.interests || []).join(", ") || "—" }}</p>
          </div>
          <div>
            <b>Первый родитель</b>
            <p>
              {{
                [a.User?.lastName, a.User?.firstName, a.User?.middleName]
                  .filter(Boolean)
                  .join(" ") ||
                a.User?.name ||
                "—"
              }}
            </p>
            <p>{{ a.User?.email || "—" }}</p>
            <p>{{ a.User?.phone || "—" }}</p>
          </div>
          <div v-if="a.User?.secondParentLastName">
            <b>Второй родитель</b>
            <p>
              {{
                [
                  a.User.secondParentLastName,
                  a.User.secondParentFirstName,
                  a.User.secondParentMiddleName,
                ]
                  .filter(Boolean)
                  .join(" ")
              }}
            </p>
            <p>{{ a.User.secondParentEmail }}</p>
            <p>{{ a.User.secondParentPhone }}</p>
          </div>
          <div>
            <b>Кружок и комментарий</b>
            <p>{{ a.Club?.title || "—" }}</p>
            <p>{{ a.note || "Комментарий не указан" }}</p>
          </div>
        </div>
      </div>
    </section>
    <div v-if="modal" class="modal-backdrop" @click.self="modal = false">
      <form class="modal-card" @submit.prevent="save">
        <div class="modal-heading">
          <h2>{{ editing ? "Редактировать кружок" : "Новый кружок" }}</h2>
          <button type="button" class="icon-btn" @click="modal = false">
            <X />
          </button>
        </div>
        <div class="photo-upload">
          <div class="photo-preview">
            <img v-if="preview" :src="preview" alt="Предпросмотр фотографии" />
            <div v-else class="photo-placeholder">
              <ImagePlus :size="34" /><span>Фотография кружка</span>
            </div>
          </div>
          <label class="button button-small upload-label"
            ><ImagePlus :size="15" />
            {{ preview ? "Изменить фото" : "Загрузить фото"
            }}<input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              @change="chooseImage"
              hidden
          /></label>
          <small class="muted">JPG, PNG или WEBP. Максимум 5 МБ.</small>
        </div>
        <div class="modal-fields">
          <label
            >Название кружка<input
              v-model.trim="form.title"
              required
              minlength="3"
              maxlength="180"
              placeholder="Например, Студия робототехники"
          /></label>
          <label
            >Категория<select v-model="form.categoryId" required>
              <option disabled value="">Выберите направление</option>
              <option v-for="c in categories" :key="c.id" :value="c.id">
                {{ c.name }}
              </option>
            </select></label
          >
          <label class="full-field"
            >Описание<textarea
              v-model.trim="form.description"
              required
              minlength="20"
              maxlength="3000"
              rows="3"
              placeholder="Подробно расскажите о занятиях (не менее 20 символов)"
            />
          </label>
          <label
            >Город<input
              v-model.trim="form.city"
              required
              minlength="2"
              maxlength="100"
              pattern="[А-Яа-яЁёA-Za-z -]+"
          /></label>
          <label
            >Адрес<input
              v-model.trim="form.address"
              required
              minlength="5"
              maxlength="255"
              placeholder="Улица, дом"
          /></label>
          <label
            >Широта<input
              v-model.trim="form.latitude"
              type="number"
              min="-90"
              max="90"
              step="0.0000001"
              placeholder="От -90 до 90"
          /></label>
          <label
            >Долгота<input
              v-model.trim="form.longitude"
              type="number"
              min="-180"
              max="180"
              step="0.0000001"
              placeholder="От -180 до 180"
          /></label>
          <label class="full-field"
            >Интересы кружка через запятую<input
              v-model.trim="form.interests"
              maxlength="500"
              placeholder="Например, рисование, творчество, живопись"
            /><small class="muted"
              >По этим тегам кружок попадёт в фильтр и персональные
              рекомендации.</small
            ></label
          >
          <label
            >Возраст от<input
              v-model.number="form.ageFrom"
              type="number"
              min="2"
              max="18"
              required
          /></label>
          <label
            >Возраст до<input
              v-model.number="form.ageTo"
              type="number"
              min="2"
              max="18"
              required
          /></label>
          <label
            >Цена в месяц, ₽<input
              v-model.number="form.price"
              type="number"
              min="0"
              max="100000"
              step="1"
              required
          /></label>
          <label
            >Преподаватель<input
              v-model.trim="form.teacher"
              maxlength="140"
              placeholder="ФИО преподавателя"
          /></label>
          <label
            >Уровень<input
              v-model.trim="form.level"
              maxlength="100"
              placeholder="Начальный уровень"
          /></label>
          <label
            >Телефон преподователя<input
              v-model.trim="form.phone"
              type="tel"
              pattern="[+()0-9 -]{10,25}"
              placeholder="+7 4212 00-00-00"
          /></label>
          <label class="full-field"
            >Программа<textarea
              v-model.trim="form.program"
              maxlength="2000"
              rows="3"
              placeholder="Разминка; Практика; Итоговый проект"
            />
          </label>
        </div>
        <p v-if="error" class="error-text">{{ error }}</p>
        <button class="button wide" :disabled="busy">
          {{ busy ? "Сохраняем…" : "Сохранить кружок" }}
        </button>
      </form>
    </div>
  </div>
</template>
