'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transactionItems = require("../data/transactionItems.json")
    transactionItems.forEach((el) => {
      delete el.id
      el.updatedAt = el.createdAt = new Date()
    })

    await queryInterface.bulkInsert("TransactionItems", transactionItems, {})
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete("TransactionItems", null, {})
  }
};
