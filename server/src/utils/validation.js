export const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';

export function validFullName(value) {
  const name = clean(value);
  const parts = name.split(' ');
  return parts.length === 3 && parts.every(part => /^[\p{L}][\p{L}'’\-]{1,39}$/u.test(part));
}

export function validPhone(value) {
  const phone = clean(value);
  const digits = phone.replace(/\D/g, '');
  return /^[+()\d\s-]+$/.test(phone) && digits.length >= 10 && digits.length <= 15;
}

export function validEmail(value) {
  return typeof value === 'string' &&
    value.length <= 160 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export function validClub(body) {
  const title = clean(body.title);
  const description = clean(body.description);
  const address = clean(body.address);
  const city = clean(body.city);
  const ageFrom = Number(body.ageFrom);
  const ageTo = Number(body.ageTo);
  const price = Number(body.price);
  const categoryId = Number(body.categoryId);
  const phone = clean(body.phone);
  if (title.length < 3 || title.length > 180) return 'Название кружка должно содержать от 3 до 180 символов';
  if (description.length < 20 || description.length > 3000) return 'Описание должно содержать от 20 до 3000 символов';
  if (address.length < 5 || address.length > 255) return 'Укажите корректный адрес (от 5 до 255 символов)';
  if (city.length < 2 || city.length > 100 || !/^[\p{L}\s.'’-]+$/u.test(city)) return 'Укажите корректное название города';
  if (!Number.isInteger(ageFrom) || !Number.isInteger(ageTo) || ageFrom < 2 || ageTo > 18 || ageFrom > ageTo) return 'Возраст должен быть в диапазоне от 2 до 18 лет, причём «от» не может превышать «до»';
  if (body.price === undefined || body.price === '' || !Number.isFinite(price) || price < 0 || price > 100000) return 'Стоимость должна быть от 0 до 100 000 рублей';
  if (!Number.isInteger(categoryId) || categoryId < 1) return 'Выберите направление кружка';
  if (body.teacher && clean(body.teacher).length > 140) return 'Имя преподавателя слишком длинное';
  if (phone && !validPhone(phone)) return 'Укажите корректный телефон кружка';
  if (body.level && clean(body.level).length > 100) return 'Уровень не должен превышать 100 символов';
  if (body.program && clean(body.program).length > 2000) return 'Программа не должна превышать 2000 символов';
  const interestList = Array.isArray(body.interests) ? body.interests : String(body.interests ?? '').split(/[,;\n]+/).filter(Boolean);
  if (interestList.length > 15 || interestList.some(value => clean(String(value)).length > 40)) return 'Укажите не более 15 интересов, каждый длиной до 40 символов';
  const latitude = body.latitude === undefined || body.latitude === null || body.latitude === '' ? null : Number(String(body.latitude).replace(',', '.'));
  const longitude = body.longitude === undefined || body.longitude === null || body.longitude === '' ? null : Number(String(body.longitude).replace(',', '.'));
  if ((latitude === null) !== (longitude === null)) return 'Укажите одновременно широту и долготу или оставьте оба поля пустыми';
  if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) return 'Широта должна быть от -90 до 90';
  if (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) return 'Долгота должна быть от -180 до 180';
  return null;
}
