import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  name: { type: DataTypes.STRING(120), allowNull: false, validate: { len: [5, 120] } },
  lastName: { type: DataTypes.STRING(40), allowNull: false },
  firstName: { type: DataTypes.STRING(40), allowNull: false },
  middleName: { type: DataTypes.STRING(40), allowNull: false },
  secondParentLastName: { type: DataTypes.STRING(40), allowNull: true },
  secondParentFirstName: { type: DataTypes.STRING(40), allowNull: true },
  secondParentMiddleName: { type: DataTypes.STRING(40), allowNull: true },
  secondParentEmail: { type: DataTypes.STRING(160), allowNull: true },
  secondParentPhone: { type: DataTypes.STRING(30), allowNull: true },
  email: { type: DataTypes.STRING(160), allowNull: false, unique: true, validate: { isEmail: true } },
  phone: { type: DataTypes.STRING(30) },
  password: { type: DataTypes.STRING(255), allowNull: false },
  role: { type: DataTypes.ENUM('parent', 'admin'), defaultValue: 'parent' }
});

export const Child = sequelize.define('Child', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  name: { type: DataTypes.STRING(120), allowNull: false, validate: { len: [5, 120] } },
  lastName: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
  firstName: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
  middleName: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
  birthDate: { type: DataTypes.DATEONLY, allowNull: false },
  interests: { type: DataTypes.JSON, defaultValue: [] }
});

export const Category = sequelize.define('Category', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  slug: { type: DataTypes.STRING(120), allowNull: false, unique: true }
});

export const Club = sequelize.define('Club', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  title: { type: DataTypes.STRING(180), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false },
  address: { type: DataTypes.STRING(255), allowNull: false },
  city: { type: DataTypes.STRING(100), allowNull: false },
  ageFrom: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 4 },
  ageTo: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 14 },
  price: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
  latitude: { type: DataTypes.DECIMAL(10, 7), allowNull: true },
  longitude: { type: DataTypes.DECIMAL(10, 7), allowNull: true },
  interests: { type: DataTypes.JSON, allowNull: true, defaultValue: [] },
  image: { type: DataTypes.STRING(500) },
  teacher: { type: DataTypes.STRING(140) },
  phone: { type: DataTypes.STRING(30) },
  level: { type: DataTypes.STRING(100) },
  program: { type: DataTypes.TEXT },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true }
});

export const Group = sequelize.define('Group', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  title: { type: DataTypes.STRING(140), allowNull: false },
  ageLabel: { type: DataTypes.STRING(80) },
  capacity: { type: DataTypes.INTEGER, defaultValue: 12 },
  weekdays: { type: DataTypes.JSON, defaultValue: [] },
  timeSlots: { type: DataTypes.JSON, defaultValue: [] }
});

export const Enrollment = sequelize.define('Enrollment', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  status: { type: DataTypes.ENUM('pending', 'confirmed', 'rejected'), defaultValue: 'pending' },
  note: { type: DataTypes.STRING(500) }
});

export const Review = sequelize.define('Review', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  rating: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1, max: 5 } },
  text: { type: DataTypes.TEXT }
});

export const Notification = sequelize.define('Notification', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  type: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'system' },
  title: { type: DataTypes.STRING(180), allowNull: false },
  message: { type: DataTypes.STRING(500), allowNull: false },
  isRead: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  link: { type: DataTypes.STRING(255), allowNull: true }
});

User.hasMany(Child, { foreignKey: { name: 'userId', allowNull: false }, onDelete: 'CASCADE' });
Child.belongsTo(User, { foreignKey: 'userId' });
Category.hasMany(Club, { foreignKey: { name: 'categoryId', allowNull: false } });
Club.belongsTo(Category, { foreignKey: 'categoryId' });
Club.hasMany(Group, { foreignKey: { name: 'clubId', allowNull: false }, onDelete: 'CASCADE' });
Group.belongsTo(Club, { foreignKey: 'clubId' });
User.hasMany(Enrollment, { foreignKey: { name: 'userId', allowNull: false } });
Enrollment.belongsTo(User, { foreignKey: 'userId' });
Child.hasMany(Enrollment, { foreignKey: { name: 'childId', allowNull: false } });
Enrollment.belongsTo(Child, { foreignKey: 'childId' });
Club.hasMany(Enrollment, { foreignKey: { name: 'clubId', allowNull: false } });
Enrollment.belongsTo(Club, { foreignKey: 'clubId' });
Group.hasMany(Enrollment, { foreignKey: 'groupId' });
Enrollment.belongsTo(Group, { foreignKey: 'groupId' });
User.hasMany(Review, { foreignKey: { name: 'userId', allowNull: false } });
Review.belongsTo(User, { foreignKey: 'userId' });
User.hasMany(Notification, { foreignKey: { name: 'userId', allowNull: false }, onDelete: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'userId' });
Club.hasMany(Review, { foreignKey: { name: 'clubId', allowNull: false } });
Review.belongsTo(Club, { foreignKey: 'clubId' });

export { sequelize };
