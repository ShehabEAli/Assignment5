const express = require('express');
const mysql2 = require('mysql2');
const app = express();
app.use(express.json())
const port = 3000;


const db = mysql2.createConnection({
    host: "127.0.0.1",
    port: 3306,
    database: "retail_store",
    user: "root",
    password: ""
});

db.connect((error) => {
    if (error) {
        console.log("Failed to connect to the DB");
    }
    else {
        console.log("DB connected Successfully");
    }
})

// ========================================================
//   Database Schema Setup From 1 to 5 which is Fixed DDL  
// ========================================================
const createSuppliersTable =
    `
CREATE TABLE IF NOT EXISTS Suppliers(
SupplierID INT AUTO_INCREMENT PRIMARY KEY,
SupplierName varchar(200) NOT NULL,
ContactNumber varchar(200)
);
`

const createProductsTable =
    `
CREATE TABLE IF NOT EXISTS Products(
ProductID INT AUTO_INCREMENT PRIMARY KEY,
ProductName VARCHAR(200),
Price DECIMAL(10,2) NOT NULL,
StockQuantity INT NOT NULL,
SupplierID INT NOT NULL,
FOREIGN KEY (SupplierID) REFERENCES Suppliers(SupplierID) 
);
`

const createSalesTable =
    `
CREATE TABLE IF NOT EXISTS Sales(
SaleID INT AUTO_INCREMENT PRIMARY KEY,
ProductID INT NOT NULL,
QuantitySold INT NOT NULL,
SaleDate DATE NOT NULL,
FOREIGN KEY (ProductID) REFERENCES Products(ProductID)
);
`

const addColumnCategoryToProductTable =
    `
ALTER TABLE products ADD COLUMN Category VARCHAR(200);
`

const RemoveColumnCategoryToProductTable =
    `
ALTER TABLE products DROP COLUMN Category;
`

const changeContactNumberInSuppliers =
    `
ALTER TABLE suppliers change ContactNumber ContactNumber VARCHAR(15);
`

const AddNotNullToProductName =
    `
ALTER TABLE products change ProductName ProductName VARCHAR(200) NOT NULL;
`
//====================================================
//  pass all the above arguments to Execute in Order
//====================================================
db.query(createSuppliersTable, (error, result, fields) => {
    if (error) {
        return console.log({ message: "Query Syntax Error", error });
    }
    return console.log({ message: "Done", result });

});


// /****************************  6 - Basic Inserts (a, b, c) ***************/
app.post('/suppliers', (req, res, next) => {
    const { SupplierName, ContactNumber } = req.body;
    const checkSupplierData = `SELECT SupplierID FROM Suppliers WHERE SupplierName = ?`;

    db.query(checkSupplierData, [SupplierName], (err, result) => {
        if (err) return res.status(500).json(err);

        if (result.length > 0) {
            return res.status(409).json({ message: "Supplier already exists" });
        }

        const insertSupplierData = `INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES(?, ?)`;
        db.query(insertSupplierData, [SupplierName, ContactNumber], (err, result) => {
            if (err) return res.status(500).json(err);

            res.status(201).json({
                message: "Supplier created successfully",
                supplierId: result.insertId
            });
        });
    });

});

app.post('/products', (req, res, next) => {
    const { ProductName, Price, StockQuantity, SupplierID } = req.body;
    if (!ProductName || !Price || !StockQuantity || !SupplierID) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    db.query(`SELECT SupplierID FROM Suppliers WHERE SupplierID = ?`,
        [SupplierID], (err, result) => {
            if (result.length === 0) {
                return res.status(409).json({ message: "Supplier not found" });
            }
        })

    const checkProductData = `SELECT ProductID FROM Products WHERE ProductName = ?`;
    db.query(checkProductData, [ProductName], (err, result) => {
        if (err) return res.status(500).json(err);

        if (result.length > 0) {
            return res.status(409).json({ message: "Product already exists" });
        }
        const insertProductData = `INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES(?, ?, ?, ?)`;
        db.query(insertProductData, [ProductName, Price, StockQuantity, SupplierID], (err, result) => {
            if (err) return res.status(500).json(err);

            res.status(201).json({
                message: "Product created successfully",
                ProductID: result.insertId
            })
        })
    })
});

app.post('/sales', (req, res, next) => {
    const { ProductName, QuantitySold, SaleDate } = req.body;
    if (!ProductName || !QuantitySold || !SaleDate) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    db.query(`SELECT ProductID FROM Products WHERE ProductName = ?`,
        [ProductName], (err, result) => {
            if (err) return res.status(500).json(err);

            if (result.length === 0) {
                return res.status(409).json({ message: "Product not found" });
            }
            const ProductID = result[0].ProductID;
            db.query(`INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, ?, ?)`,
                [ProductID, QuantitySold, SaleDate], (err, result) => {
                    if (err) return res.status(500).json(err);

                    res.status(201).json({
                        message: "Sale recorded successfully",
                        saleId: result.insertId
                    });
                })
        })

});

// /***********  7 - Update the Price of products **************************/
app.patch('/products/:name', (req, res, next) => {
    const { name } = req.params;
    const { price } = req.body;
    if (!price) {
        return res.status(400).json({ message: "Price is required" });
    }
    db.query(
        `UPDATE Products SET Price = ? WHERE ProductName = ?`,
        [price, name], (err, result) => {
            if (err) return res.status(500).json(err);

            if (result.affectedRows === 0) {
                return res.status(404).json({ message: "Product not found" });
            }
            res.json({ message: `Price of ${name} updated to ${price}` });
        });
});

// /***********  8 - Delete the products ***********************************/
app.delete('/products/:name', (req, res, next) => {
    const { name } = req.params;
    db.query(
        `DELETE FROM Products WHERE ProductName = ?`,
        [name], (err, result) => {
            if (err) return res.status(500).json(err);

            if (result.affectedRows === 0) {
                return res.status(404).json({ message: "Product not found" });
            }
            res.json({ message: `The product ${name} Deleted successfully` });
        });
});

// /***********  9 - Retrieve the total quantity sold for each product *****/
app.get('/products/sold', (req, res, next) => {
    db.query(`SELECT ProductID, SUM(QuantitySold) AS TotalSold FROM Sales GROUP BY ProductID`,
        (err, result) => {
            if (err) return res.status(500).json(err);

            return res.json({ Data: result })
        });
})

// /***********  10 - Get the product with the highest stock ***************/
app.get('/products/highest-stock', (req, res, next) => {
    db.query(`SELECT * FROM Products ORDER BY StockQuantity DESC LIMIT 1`,
        (err, result) => {
            if (err) return res.status(500).json(err);

            return res.json({ Data: result });
        })
})

// /***********  11 - Find suppliers with names starting with 'F' ***********/
app.get('/suppliers', (req, res, next) => {
    const { startsWith } = req.query;
    db.query(`SELECT SupplierName FROM Suppliers WHERE SupplierName LIKE ?`,
        [`${startsWith}%`],
        (err, result) => {
            if (err) return res.status(500).json(err);

            return res.json({ Data: result });
        })
})

// /***********  12 - Show all products that have never been sold ***********/
app.get('/products/never-sold', (req, res, next) => {
    db.query(`SELECT * FROM Products WHERE ProductID NOT IN(SELECT DISTINCT ProductID
    FROM sales)`,
        (err, result) => {
            if (err) return res.status(500).json(err);

            return res.json({ Data: result });
        })
})

// /***********  13 - Get all sales along with product name and sale date *****/
app.get('/products/all-sales', (req, res, next) => {
    db.query(`SELECT 
    p.ProductID,
    p.ProductName,
    SUM(s.QuantitySold)      AS TotalSold,
    MAX(s.SaleDate)     AS LastSaleDate
    FROM Sales s
    JOIN Products p 
    ON s.ProductID = p.ProductID
    GROUP BY p.ProductID, p.ProductName;`,
        (err, result) => {
            if (err) return res.status(500).json(err);

            return res.json({ Data: result });
        })
})

// /***********  14 -   Create a user “store_manager” and give them SELECT, INSERT, and UPDATE permissions on all tables *****/
    // CREATE USER IF NOT EXISTS 'store_manager'@'%' IDENTIFIED BY 'password';
    // GRANT SELECT, INSERT, UPDATE ON retail_store.* TO 'store_manager'@'%';
    // FLUSH PRIVILEGES;

// /***********  15 -   Revoke UPDATE permission from “store_manager” *****/
    // REVOKE UPDATE ON retail_store.* FROM 'store_manager'@'%';
    // FLUSH PRIVILEGES;

// /***********  16 -   Grant DELETE permission to “store_manager” only on the Sales table *****/
    // GRANT DELETE ON retail_store.Sales TO 'store_manager'@'%';
    // FLUSH PRIVILEGES;

app.listen(port, () => {
    console.log(`Server running successfully on ${port} 🚀🚀`);
})


