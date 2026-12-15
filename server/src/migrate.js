import { DataTypes } from 'sequelize';
import { sequelize, Club } from './models/index.js';

// Idempotent schema update for databases created by earlier KidsConnect versions.
export async function migrateSchema() {
  const queryInterface = sequelize.getQueryInterface();
  const tableName = Club.getTableName();
  const columns = await queryInterface.describeTable(tableName);

  if (!columns.latitude) {
    await queryInterface.addColumn(tableName, 'latitude', {
      type: DataTypes.DECIMAL(10, 7),
      allowNull: true
    });
  }
  if (!columns.longitude) {
    await queryInterface.addColumn(tableName, 'longitude', {
      type: DataTypes.DECIMAL(10, 7),
      allowNull: true
    });
  }
  if (!columns.interests) {
    await queryInterface.addColumn(tableName, 'interests', {
      type: DataTypes.JSON,
      allowNull: true
    });
  }
}
