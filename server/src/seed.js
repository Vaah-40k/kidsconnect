import bcrypt from 'bcryptjs';
import { Category, Club, Group, User, Child, Enrollment } from './models/index.js';


function inferClubInterests(title, category) {
  const value = String(title || '').toLocaleLowerCase('ru');
  const rules = [
    [/футбол/, ['футбол', 'спорт', 'командные игры']],
    [/атлетик|бег/, ['лёгкая атлетика', 'бег', 'спорт']],
    [/гимнастик/, ['гимнастика', 'акробатика', 'спорт']],
    [/плаван/, ['плавание', 'спорт']],
    [/танц/, ['танцы', 'музыка', 'спорт']],
    [/карате/, ['карате', 'единоборства', 'спорт']],
    [/шахмат/, ['шахматы', 'логика', 'стратегия']],
    [/рисован|палитр/, ['рисование', 'живопись', 'творчество']],
    [/театр/, ['театр', 'актёрское мастерство', 'творчество']],
    [/гончар|глин/, ['лепка', 'керамика', 'творчество']],
    [/вокал|голос/, ['вокал', 'музыка', 'пение']],
    [/дизайн/, ['дизайн', 'творчество', 'рисование']],
    [/робот|программ|код/, ['робототехника', 'программирование', 'конструирование', 'наука']],
    [/химик|хим/, ['химия', 'наука', 'эксперименты']],
    [/исследоват|наук/, ['наука', 'эксперименты', 'исследования']],
    [/авиамодел/, ['моделирование', 'конструирование', 'техника']],
    [/китай|немец|англий/, ['языки', 'иностранные языки', 'общение']]
  ];
  const match = rules.find(([pattern]) => pattern.test(value));
  if (match) return match[1];
  const fallbacks = {
    'Спорт': ['спорт', 'физическая активность'],
    'Искусство': ['творчество', 'искусство'],
    'Наука': ['наука', 'исследования'],
    'Языки': ['языки', 'общение']
  };
  return fallbacks[category] || [];
}

const baseData = [
  { name: 'Спорт', slug: 'sport', clubs: [
    ['Лёгкая атлетика (в Юбилейном мкр.)','Тренировки для детей с разным уровнем подготовки. Развиваем выносливость, координацию и уверенность в себе.','Юбилейный микрорайон, спортивный комплекс','Хабаровск',7,16,1800,'Мария Петрова','Базовый уровень','Разминка и ОФП; Техника бега; Прыжки и эстафеты; Участие в соревнованиях'],
    ['Футбольная школа «Старт»','Командные тренировки, техника владения мячом и игровые занятия.','ул. Спортивная, 12','Хабаровск',5,14,2200,'Александр Иванов','Начальный уровень','Ведение мяча; Передачи; Командная игра'],
    ['Гимнастика для детей','Занятия общей физической подготовкой и гимнастикой.','ул. Ленина, 8','Хабаровск',4,10,1600,'Елена Смирнова','Любой уровень','Растяжка; Баланс; Акробатические элементы']
  ]},
  { name: 'Искусство', slug: 'art', clubs: [
    ['Студия рисования «Палитра»','Рисование, живопись и творческие проекты для юных художников.','ул. Музыкальная, 5','Хабаровск',5,15,2000,'Ольга Волкова','Без подготовки','Основы композиции; Цветоведение; Живопись'],
    ['Театральная студия','Актёрское мастерство, сценическая речь и постановка спектаклей.','ул. Молодёжная, 4','Хабаровск',8,16,1900,'Анна Кузнецова','Любой уровень','Сценическая речь; Импровизация; Постановка спектакля']
  ]},
  { name: 'Наука', slug: 'science', clubs: [
    ['Юный робототехник','Создание моделей, основы программирования и инженерное мышление.','ул. Техническая, 21','Хабаровск',7,15,2500,'Дмитрий Соколов','Начальный уровень','Конструирование; Основы алгоритмов; Проектная работа'],
    ['Школа юного исследователя','Эксперименты и занимательные занятия по естественным наукам.','ул. Научная, 2','Хабаровск',6,12,2100,'Ирина Белова','Без подготовки','Безопасность опытов; Эксперименты; Наблюдения']
  ]},
  { name: 'Языки', slug: 'languages', clubs: [
    ['Английский для детей','Игровые занятия, разговорная практика и развитие словарного запаса.','ул. Центральная, 17','Хабаровск',5,13,2300,'Екатерина Орлова','Начальный уровень','Лексика; Диалоги; Игровая практика']
  ]}
];

// Дополнительные 13 кружков. Проверка по названию делает заполнение БД безопасным при каждом запуске сервера.
const extraClubs = [
  { category:'Спорт', title:'Детская школа плавания «Дельфин»', description:'Обучение плаванию с нуля, развитие дыхания, координации и уверенности в воде под контролем тренера.', address:'ул. Водная, 6', city:'Хабаровск', ageFrom:3, ageTo:14, price:2800, teacher:'Наталья Крылова', level:'От начального до продвинутого', program:'Адаптация к воде; Дыхательные упражнения; Техника плавания; Игровые занятия' },
  { category:'Спорт', title:'Современные танцы «Ритм»', description:'Танцевальные занятия для развития пластики, чувства ритма, музыкальности и командной работы.', address:'ул. Танцевальная, 14', city:'Хабаровск', ageFrom:4, ageTo:16, price:1900, teacher:'Полина Захарова', level:'Любой уровень', program:'Разминка; Базовые движения; Постановка танца; Отчётные выступления' },
  { category:'Спорт', title:'Детское карате «Путь»', description:'Основы карате, дисциплина, самоконтроль и общая физическая подготовка в безопасном формате.', address:'ул. Победы, 9', city:'Хабаровск', ageFrom:5, ageTo:16, price:2100, teacher:'Сергей Миронов', level:'Начальный уровень', program:'ОФП; Стойки и перемещения; Базовая техника; Правила безопасности' },
  { category:'Искусство', title:'Гончарная мастерская «Глина»', description:'Знакомство с глиной и керамикой: дети создают собственные изделия и учатся работать с формой и цветом.', address:'ул. Творческая, 3', city:'Хабаровск', ageFrom:4, ageTo:15, price:2400, teacher:'Виктория Лебедева', level:'Без подготовки', program:'Знакомство с материалом; Ручная лепка; Работа за кругом; Роспись изделий' },
  { category:'Искусство', title:'Вокальная студия «Голос»', description:'Развитие слуха, голоса и музыкальной памяти. Индивидуальные упражнения и ансамблевое пение.', address:'ул. Музыкальная, 18', city:'Хабаровск', ageFrom:5, ageTo:17, price:2000, teacher:'Татьяна Белова', level:'Любой уровень', program:'Дыхание; Интонация; Работа с репертуаром; Ансамбль' },
  { category:'Искусство', title:'Мастерская юного дизайнера', description:'Основы дизайна, создание коллажей, макетов и творческих проектов из разных материалов.', address:'ул. Художников, 11', city:'Хабаровск', ageFrom:7, ageTo:17, price:2200, teacher:'Алина Фёдорова', level:'Начальный уровень', program:'Цвет и композиция; Коллаж; Макетирование; Презентация проекта' },
  { category:'Наука', title:'Программирование для начинающих', description:'Первые шаги в алгоритмах и программировании через понятные задачи и небольшие проекты.', address:'ул. Техническая, 8', city:'Хабаровск', ageFrom:7, ageTo:17, price:2600, teacher:'Максим Орлов', level:'Без подготовки', program:'Логика; Алгоритмы; Основы кода; Собственный мини-проект' },
  { category:'Наука', title:'Юный химик: лаборатория опытов', description:'Знакомство с химией через безопасные демонстрации, наблюдения и простые эксперименты.', address:'ул. Научная, 15', city:'Хабаровск', ageFrom:8, ageTo:16, price:2300, teacher:'Оксана Громова', level:'Начальный уровень', program:'Лабораторная безопасность; Наблюдения; Простые реакции; Дневник опытов' },
  { category:'Наука', title:'Авиамоделирование «Крылья»', description:'Создание моделей летательных аппаратов, знакомство с аэродинамикой и инженерным конструированием.', address:'ул. Инженерная, 4', city:'Хабаровск', ageFrom:9, ageTo:17, price:2500, teacher:'Павел Никитин', level:'Начальный уровень', program:'Основы аэродинамики; Чертежи; Сборка модели; Испытания' },
  { category:'Языки', title:'Китайский язык в игровой форме', description:'Изучение китайского языка через диалоги, игры, песни и знакомство с культурой.', address:'ул. Центральная, 22', city:'Хабаровск', ageFrom:6, ageTo:16, price:2400, teacher:'Людмила Чжан', level:'С нуля', program:'Произношение; Иероглифы; Базовая лексика; Диалоги' },
  { category:'Языки', title:'Немецкий для школьников', description:'Практический немецкий язык: разговорные ситуации, чтение, аудирование и небольшие проекты.', address:'ул. Учебная, 7', city:'Хабаровск', ageFrom:8, ageTo:17, price:2300, teacher:'Марина Шульц', level:'С нуля', program:'Произношение; Лексика; Диалоги; Чтение' },
  { category:'Языки', title:'Английский клуб «Speak Up»', description:'Разговорный английский в небольших группах: игры, обсуждения и проектные задания.', address:'ул. Школьная, 19', city:'Хабаровск', ageFrom:4, ageTo:15, price:2100, teacher:'Дарья Павлова', level:'От начального', program:'Разговорная практика; Игры; Аудирование; Мини-проекты' },
  { category:'Спорт', title:'Шахматный клуб «Белая ладья»', description:'Развитие логики, памяти и стратегического мышления. Подходит для начинающих и продолжающих.', address:'ул. Интеллектуальная, 2', city:'Хабаровск', ageFrom:5, ageTo:17, price:1500, teacher:'Андрей Соколов', level:'Любой уровень', program:'Правила; Тактика; Стратегия; Учебные турниры' }
];

const parents = [
  ['Иванов','Алексей','Сергеевич'],['Петрова','Мария','Андреевна'],['Сидоров','Дмитрий','Олегович'],['Кузнецова','Анна','Викторовна'],['Смирнов','Павел','Игоревич'],
  ['Попова','Елена','Дмитриевна'],['Васильев','Андрей','Михайлович'],['Соколова','Ольга','Павловна'],['Михайлов','Сергей','Александрович'],['Новикова','Татьяна','Ильинична'],
  ['Фёдоров','Максим','Романович'],['Морозова','Ирина','Сергеевна'],['Волков','Никита','Денисович'],['Алексеева','Екатерина','Олеговна'],['Лебедев','Роман','Алексеевич'],
  ['Семёнова','Наталья','Владимировна'],['Егоров','Кирилл','Петрович'],['Павлова','Дарья','Максимовна'],['Козлов','Михаил','Андреевич'],['Степанова','Юлия','Игоревна'],
  ['Орлов','Владимир','Сергеевич'],['Зайцева','Светлана','Романовна'],['Борисов','Артём','Евгеньевич'],['Громова','Алина','Вадимовна'],['Никитин','Илья','Дмитриевич']
];
const childFirstNames = ['Артём','София','Марк','Алиса','Матвей','Варвара','Тимофей','Полина','Даниил','Милана','Егор','Ева','Роман','Виктория','Лев','Анастасия','Мирон','Ксения','Фёдор','Дарья','Никита','Ульяна','Иван','Мария','Глеб','Арина','Ярослав','Таисия','Денис','Елизавета','Платон','Вероника','Макар','Кира','Савелий','Василиса','Степан','Агата','Константин','Лилия','Богдан','Амина','Владислав','Злата','Олег','Эмилия','Давид','Ника','Пётр','Марта'];
const childMiddleNames = ['Алексеевич','Алексеевна','Дмитриевич','Дмитриевна','Сергеевич','Сергеевна','Андреевич','Андреевна','Иванович','Ивановна'];
const childCounts = [1,2,3,2,1,2,3,1,2,2,3,1,2,3,1,2,2,3,1,2,3,1,2,2,3];
const ageForChild = index => 3 + ((index * 7 + 2) % 13); // 3–15 лет, то есть все дети старше двух лет
function birthDateForAge(age, offset) {
  const d = new Date();
  d.setHours(12,0,0,0);
  d.setFullYear(d.getFullYear() - age);
  d.setDate(Math.max(1, d.getDate() - (offset % 20)));
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function ageAtDate(birthDate) {
  const [y,m,d] = birthDate.split('-').map(Number);
  const now = new Date();
  return now.getFullYear() - y - ((now.getMonth()+1 < m || (now.getMonth()+1 === m && now.getDate() < d)) ? 1 : 0);
}

export async function seed() {
  // Базовый каталог — создаём недостающие записи, не перезаписывая данные администратора.
  for (const item of baseData) {
    const [category] = await Category.findOrCreate({ where:{ slug:item.slug }, defaults:{ name:item.name, slug:item.slug } });
    for (const c of item.clubs) {
      const [club, created] = await Club.findOrCreate({ where:{ title:c[0] }, defaults:{ title:c[0], description:c[1], address:c[2], city:c[3], ageFrom:c[4], ageTo:c[5], price:c[6], teacher:c[7], level:c[8], program:c[9], categoryId:category.id, interests:inferClubInterests(c[0], item.name), image:null, phone:'+7 (4212) 00-00-00' } });
      if (!Array.isArray(club.interests) || !club.interests.length) await club.update({ interests: inferClubInterests(c[0], item.name) });
      if (created) await Group.bulkCreate([
        { clubId:club.id, title:'Группа начальной подготовки', ageLabel:`${c[4]}–${c[5]} лет`, capacity:12, weekdays:['Пн','Ср','Пт'], timeSlots:['16:00 – 17:00','17:00 – 18:00'] },
        { clubId:club.id, title:'Группа выходного дня', ageLabel:`${c[4]}–${c[5]} лет`, capacity:10, weekdays:['Сб','Вс'], timeSlots:['10:00 – 11:00'] }
      ]);
    }
  }

  const extraClubRecords = [];
  for (const item of extraClubs) {
    const category = await Category.findOne({ where:{ name:item.category } });
    const [club] = await Club.findOrCreate({ where:{ title:item.title }, defaults:{ title:item.title, description:item.description, address:item.address, city:item.city, ageFrom:item.ageFrom, ageTo:item.ageTo, price:item.price, teacher:item.teacher, level:item.level, program:item.program, categoryId:category.id, interests:inferClubInterests(item.title, item.category), image:null, phone:'+7 (4212) 00-00-00', isActive:true } });
    if (!Array.isArray(club.interests) || !club.interests.length) await club.update({ interests: inferClubInterests(item.title, item.category) });
    if (!(await Group.count({ where:{ clubId:club.id } }))) {
      await Group.bulkCreate([
        { clubId:club.id, title:'Основная группа', ageLabel:`${club.ageFrom}–${club.ageTo} лет`, capacity:30, weekdays:['Пн','Ср','Пт'], timeSlots:['16:00 – 17:00','17:00 – 18:00'] },
        { clubId:club.id, title:'Группа выходного дня', ageLabel:`${club.ageFrom}–${club.ageTo} лет`, capacity:30, weekdays:['Сб','Вс'], timeSlots:['10:00 – 11:00'] }
      ]);
    }
    extraClubRecords.push(club);
  }

  // 25 демонстрационных семей, у каждой от одного до трёх детей.
  const demoPassword = await bcrypt.hash('KidsConnect2026!', 10);
  const parentEmails = [
    'aleksey.ivanov@mail.ru','maria.petrova@yandex.ru','dmitry.sidorov@gmail.com','anna.kuznetsova@mail.ru','pavel.smirnov@yandex.ru',
    'elena.popova@gmail.com','andrey.vasilyev@mail.ru','olga.sokolova@yandex.ru','sergey.mikhailov@gmail.com','tatyana.novikova@mail.ru',
    'maxim.fedorov@yandex.ru','irina.morozova@gmail.com','nikita.volkov@mail.ru','ekaterina.alekseeva@yandex.ru','roman.lebedev@gmail.com',
    'natalya.semenova@mail.ru','kirill.egorov@yandex.ru','darya.pavlova@gmail.com','mikhail.kozlov@mail.ru','yulia.stepanova@yandex.ru',
    'vladimir.orlov@gmail.com','svetlana.zaytseva@mail.ru','artem.borisov@yandex.ru','alina.gromova@gmail.com','ilya.nikitin@mail.ru'
  ];
  const latinSurnames = ['ivanov','petrova','sidorov','kuznetsova','smirnov','popova','vasilyev','sokolova','mikhailov','novikova','fedorov','morozova','volkov','alekseeva','lebedev','semenova','egorov','pavlova','kozlov','stepanova','orlov','zaytseva','borisov','gromova','nikitin'];
  let childIndex = 0;
  for (let p = 0; p < parents.length; p++) {
    const [lastName, firstName, middleName] = parents[p];
    const email = parentEmails[p];
    const legacyPhone = `+7 900 ${String(100+p).padStart(3,'0')}-00-${String(10+p).padStart(2,'0')}`;
    const secondParentEmail = `alexander.${latinSurnames[p]}@mail.ru`;
    const parentData = {
      name:`${lastName} ${firstName} ${middleName}`, lastName, firstName, middleName, email,
      phone:`+7 900 ${String(100+p).padStart(3,'0')}-00-${String(10+p).padStart(2,'0')}`,
      role:'parent',
      ...(p % 3 === 0 ? { secondParentLastName:lastName, secondParentFirstName:'Александр', secondParentMiddleName:'Игоревич', secondParentEmail, secondParentPhone:`+7 900 ${String(200+p).padStart(3,'0')}-11-${String(20+p).padStart(2,'0')}` } : {})
    };
    let user = await User.findOne({ where:{ email } }) || await User.findOne({ where:{ phone:legacyPhone, role:'parent' } });
    if (user) {
      // При обновлении старых демонстрационных данных сохраняем аккаунт, пароль, детей и заявки.
      await user.update({ ...parentData, ...(p % 3 === 0 ? {} : { secondParentEmail:null }) });
    } else {
      [user] = await User.findOrCreate({ where:{ email }, defaults:{ ...parentData, password:demoPassword } });
    }

    for (let c = 0; c < childCounts[p]; c++) {
      const first = childFirstNames[childIndex % childFirstNames.length];
      const middle = childMiddleNames[(childIndex * 3) % childMiddleNames.length];
      const age = ageForChild(childIndex);
      let child = await Child.findOne({ where:{ userId:user.id, lastName, firstName:first } });
      if (!child) child = await Child.create({
        userId:user.id, lastName, firstName:first, middleName:middle,
        name:`${lastName} ${first} ${middle}`, birthDate:birthDateForAge(age, childIndex),
        interests:[['спорт','плавание'],['рисование','творчество'],['робототехника','наука'],['языки','музыка']][childIndex % 4]
      });

      const actualAge = ageAtDate(child.birthDate);
      const eligible = extraClubRecords.filter(club => actualAge >= club.ageFrom && actualAge <= club.ageTo);
      const club = eligible[(childIndex * 5 + p) % eligible.length] || extraClubRecords[0];
      const group = await Group.findOne({ where:{ clubId:club.id }, order:[['id','ASC']] });
      const existing = await Enrollment.findOne({ where:{ userId:user.id, childId:child.id, clubId:club.id } });
      if (!existing) await Enrollment.create({
        userId:user.id, childId:child.id, clubId:club.id, groupId:group?.id || null,
        status:childIndex % 5 === 0 ? 'pending' : 'confirmed',
        note:'Демонстрационная заявка для проверки личного кабинета и панели администратора'
      });
      childIndex++;
    }
  }
}
