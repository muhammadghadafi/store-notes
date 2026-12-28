'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class Transaction extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      Transaction.belongsTo(models.User, { foreignKey: "userId" })
      Transaction.hasMany(models.TransactionItem, { foreignKey: "transactionId" })
    }
  }

  Transaction.init({
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      validate: {
        notNull: {
          msg: 'Date is required'
        },
        isDate: {
          msg: 'Invalid date format'
        }
      }
    },
    type: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notNull: {
          msg: 'Type is required'
        },
        isIn: {
          args: [['penjualan', 'modal', 'operasional']],
          msg: 'Type must be penjualan, modal, or operasional'
        }
      }
    },
    total: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        notNull: {
          msg: 'Total is required'
        },
        isInt: {
          msg: 'Total must be a number'
        },
        min: {
          args: [1],
          msg: 'Total must be greater than 0'
        },
        max: {
          args: [2147483647],
          msg: 'Total is too large (maximum 2147483647)'
        }
      }
    },
    note: DataTypes.TEXT,
    source: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'web',
      validate: {
        isIn: {
          args: [['telegram', 'web']],
          msg: 'Source must be telegram or web'
        }
      }
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        notNull: {
          msg: 'UserId is required'
        }
      }
    }
  }, {
    sequelize,
    modelName: 'Transaction',
  });

  return Transaction;
};
