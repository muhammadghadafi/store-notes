'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class TransactionItem extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      TransactionItem.belongsTo(models.Transaction, { foreignKey: "transactionId" })
    }
  }

  TransactionItem.init({
    transactionId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        notNull: {
          msg: 'TransactionId is required'
        }
      }
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notNull: {
          msg: 'Item name is required'
        },
        notEmpty: {
          msg: 'Item name is required'
        }
      }
    },
    quantity: {
      type: DataTypes.FLOAT,
      validate: {
        min: {
          args: [0],
          msg: 'Quantity cannot be negative'
        }
      }
    },
    unit: DataTypes.STRING,
    price: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        notNull: {
          msg: 'Item price is required'
        },
        isInt: {
          msg: 'Item price must be a number'
        },
        min: {
          args: [1],
          msg: 'Item price must be greater than 0'
        },
        max: {
          args: [2147483647],
          msg: 'Item price is too large (maximum 2147483647)'
        }
      }
    }
  }, {
    sequelize,
    modelName: 'TransactionItem',
  });

  return TransactionItem;
};
