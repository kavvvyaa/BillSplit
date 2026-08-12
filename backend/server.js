const express = require("express");
const app= express();
const PORT =5000;

app.get("/",(req,res) =>{
    res.send("BillSplit Backend is running");
});

app.listen(PORT,() =>{
    console.log(`Server is running on port ${PORT}`);
});