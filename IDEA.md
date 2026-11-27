# Smart Mess Management System
## Complete Initial Idea & Requirements Document
**Project Type:** Website + Web-Based Management Software  
**Project Status:** Initial Idea Collection & Requirement Exploration  
**Language:** Bengali / English  
**Currency:** Bangladeshi Taka (BDT)

---

# 1. Project Overview

আমি একটি সম্পূর্ণ Smart Mess Management System তৈরি করতে চাই। এটি মূলত একটি ওয়েবসাইট হবে, যার Frontend-এ একটি সুন্দর, আধুনিক ও Professional Website থাকবে এবং Backend-এ একটি পূর্ণাঙ্গ Management Software হিসেবে কাজ করবে।

এই সিস্টেমের মাধ্যমে একটি মেসের যাবতীয় কার্যক্রম, সদস্যদের তথ্য, দৈনন্দিন মিলের হিসাব, বাজার, বাজারের দায়িত্ব, টয়লেট পরিষ্কারের দায়িত্ব, মাসিক খরচ, টাকা জমা, বকেয়া, রুম ভাড়া, চালের হিসাব, বিদ্যুৎ বিল, উন্নয়ন ফান্ড, ম্যানেজারদের হিসাব, অনুষ্ঠান ও অন্যান্য কার্যক্রম এক জায়গা থেকে পরিচালনা করা যাবে।

প্রত্যেক সদস্যের নিজস্ব Account এবং Dashboard থাকবে। সেখানে সে নিজের ব্যক্তিগত হিসাব, মাসিক খরচ, মিল, টাকা জমা, চালের হিসাব, পূর্ববর্তী মাসের হিসাব, দায়িত্ব ও অন্যান্য তথ্য দেখতে পারবে।

একই সঙ্গে Admin এবং বিভিন্ন Manager-এর জন্য আলাদা Dashboard থাকবে। প্রত্যেকের নিজস্ব দায়িত্ব অনুযায়ী নির্দিষ্ট তথ্য দেখা ও পরিচালনা করার সুযোগ থাকবে।

সিস্টেমটি এমনভাবে তৈরি করতে চাই, যাতে সব তথ্য পরস্পরের সঙ্গে Connected থাকে। Backend-এ কোনো দায়িত্ব, হিসাব বা তথ্য পরিবর্তন করলে সংশ্লিষ্ট সদস্যের Dashboard এবং প্রয়োজন অনুযায়ী Public Website-এ সেটি স্বয়ংক্রিয়ভাবে আপডেট হয়।

মূল লক্ষ্য হলো মেসের প্রচলিত খাতা, Excel Sheet, আলাদা আলাদা হিসাব এবং ম্যানুয়াল দায়িত্ব বণ্টনের পরিবর্তে একটি Centralized Digital Management System তৈরি করা।

# 2. Website Structure

ওয়েবসাইটের দুটি প্রধান অংশ থাকবে।

### 2.1 Public Website

যে কেউ ওয়েবসাইটে প্রবেশ করে মেস সম্পর্কে সাধারণ তথ্য দেখতে পারবে।

প্রধান পেজগুলো:

- Home
- About Mess
- Members
- Gallery
- Contact
- Login

প্রয়োজন অনুযায়ী আরও পেজ যুক্ত করা যাবে।

### 2.2 Private Management Software

Login করার পরে প্রত্যেক ব্যবহারকারী তার Role অনুযায়ী Dashboard দেখতে পাবে।

সম্ভাব্য Dashboard:

- Admin Dashboard
- Mess Monitor Dashboard
- Online Manager Dashboard
- Meal Manager Dashboard
- Development Manager Dashboard
- General Member Dashboard

প্রত্যেক Dashboard-এর তথ্য ও Permission আলাদা হবে।

# 3. Homepage

Homepage হবে মেসের মূল Public Website Page। এখানে মেসের পরিচিতি, বর্তমান কার্যক্রম, গুরুত্বপূর্ণ হিসাব ও প্রয়োজনীয় তথ্য সুন্দরভাবে উপস্থাপন করা হবে।

Homepage-এ নিচের Section-গুলো থাকবে।

### 3.1 Hero Section

- Mess Name
- Attractive Banner
- Short Introduction
- Mess-related Image
- প্রয়োজন অনুযায়ী Contact বা Join Us Button

### 3.2 About Mess

মেস সম্পর্কে সংক্ষিপ্ত পরিচিতি, পরিবেশ, নিয়মকানুন, সুযোগ-সুবিধা ও অন্যান্য তথ্য।

### 3.3 Mess Statistics

কিছু গুরুত্বপূর্ণ তথ্য Dynamicভাবে দেখানো হবে।

যেমন:

- Total Active Members
- Total Rooms
- Current Meal Rate
- Current Month Total Meals
- Current Month Market Expense
- Total Market Collection / Deposits
- Current Electricity Bill
- Upcoming Feast

### 3.4 Dynamic Notice / Scrolling Ticker

Homepage-এর উপরে বা নির্দিষ্ট জায়গায় একটি Dynamic Notice Bar থাকবে।

এখানে প্রয়োজন অনুযায়ী তথ্য দেখানো হবে:

- আজকের মিলের সংখ্যা
- আজকের বাজারের খরচ
- নির্ধারিত Fixed Meal
- বর্তমান বিদ্যুৎ বিল
- বিদ্যুৎ বিলের শেষ তারিখ
- আসন্ন টয়লেট পরিষ্কারের দায়িত্ব
- আসন্ন Feast
- গুরুত্বপূর্ণ নোটিশ
- অন্যান্য জরুরি ঘোষণা

Admin বা অনুমোদিত Manager Backend থেকে Notice যোগ, Edit, Delete এবং Expiration Date নির্ধারণ করতে পারবে।

Ticker-এর Text Direction ও Animation Style পরিবর্তনের সুবিধা রাখা যেতে পারে।

### 3.5 Today's Meal Information

আজকের Lunch ও Dinner-এর তথ্য এবং কতজন সদস্য মিল খাবে তা দেখা যাবে।

### 3.6 Current Market Information

- আজকের বাজারের দায়িত্বে কে আছে
- আজকের বাজারের তালিকা
- বাজারের আনুমানিক খরচ
- বাজার সম্পন্ন হয়েছে কি না
- বাজারের প্রকৃত খরচ

### 3.7 Upcoming Toilet Cleaning

আগামীতে কোন তারিখে কোন সদস্য কোন টয়লেট পরিষ্কার করবে তা Homepage-এ দেখানো হবে।

### 3.8 Current Electricity Bill

- বর্তমান বিদ্যুৎ বিলের পরিমাণ
- বিলের শেষ তারিখ
- Paid / Unpaid Status
- বিল পরিশোধের তারিখ

নতুন বিদ্যুৎ বিল Upload হলে Homepage-এ সেটি প্রদর্শিত হবে।

### 3.9 Upcoming Events

আসন্ন Birthday Party, Feast, Mess Event বা অন্যান্য অনুষ্ঠান সম্পর্কে তথ্য দেখানো যাবে।

# 4. About Mess Page

মেস সম্পর্কে বিস্তারিত পরিচিতি থাকবে।

সম্ভাব্য বিষয়:

- মেসের ইতিহাস
- মেসের পরিবেশ
- নিয়মকানুন
- সুযোগ-সুবিধা
- খাবারের ব্যবস্থা
- রুমের সুবিধা
- অন্যান্য গুরুত্বপূর্ণ তথ্য

এই তথ্যগুলো Backend থেকে Edit করা যাবে।

# 5. Members Page

এটি একটি গুরুত্বপূর্ণ Public Page হবে।

এখানে মেসের বর্তমান সদস্য, দায়িত্বপ্রাপ্ত ব্যক্তি, মালিক এবং অন্যান্য সংশ্লিষ্ট ব্যক্তির Profile Card থাকবে।

### 5.1 Member Categories

আলাদা Category বা Section থাকবে:

1. Mess Monitor
2. Mess Owner
3. Current Online Manager
4. Current Development Manager
5. Current Monthly Meal Manager
6. General Members
7. Past Members
8. Cook / Kitchen Staff

### 5.2 Member Profile Card

প্রতিটি Profile Card-এ থাকবে:

- Profile Photo
- Full Name
- Role / Designation
- Education
- Current Institution অথবা Job Title

সাধারণ সদস্যদের ক্ষেত্রে Member Badge থাকবে।

### 5.3 Member Details Modal / Profile

কোনো Profile Card-এ Click করলে বিস্তারিত তথ্য দেখা যাবে।

সম্ভাব্য তথ্য:

- Profile Photo
- Full Name
- Background / Introduction
- Home Address
- Phone Number
- Email Address
- WhatsApp
- Facebook
- Instagram
- X / Twitter
- Other Social Links
- Education
- Current Institution / Job

প্রত্যেক সদস্য নিজের Profile-এর অনুমোদিত তথ্য পরিবর্তন করতে পারবে।

Sensitive Information যেমন NID সাধারণ Public Profile-এ দেখানো যাবে না।

### 5.4 Current ও Previous Manager Ordering

Current Manager সবসময় তার Category-তে সবার উপরে থাকবে।

Previous Manager-রা নিচের দিকে থাকবে।

এটি নিচের Role-গুলোর ক্ষেত্রে প্রযোজ্য:

- Online Manager
- Mess Monitor
- Meal Manager

পুরোনো Manager-দের দায়িত্ব পালনের সময়কাল এবং পূর্ববর্তী হিসাবের ইতিহাস সংরক্ষিত থাকবে।

### 5.5 Past Members

যারা মেস ছেড়ে চলে যাবে তাদের Past Members Section-এ দেখানো হবে।

তাদের পুরোনো হিসাব ও History সংরক্ষিত থাকবে। তবে তারা নতুন Market Duty, Toilet Cleaning Duty বা ভবিষ্যতের সাধারণ কার্যক্রমে অন্তর্ভুক্ত হবে না।

# 6. Gallery Page

মেসের বিভিন্ন অনুষ্ঠান, স্মৃতি ও কার্যক্রমের জন্য আলাদা Gallery Page থাকবে।

যেকোনো Event বা Activity-এর ছবি ও ভিডিও এখানে সংরক্ষণ করা যাবে।

### 6.1 Gallery Categories

- Birthday Party
- Mess Events
- Monthly Feast
- Special Food / Feast Meal
- Outdoor Tours
- Group Trips
- Celebrations
- Other Activities

### 6.2 Gallery Album

প্রতিটি Album-এ থাকবে:

- Album Title
- Event Category
- Event Date
- Description
- Cover Photo
- Multiple Images
- Videos

উদাহরণ:

- November Birthday Celebration
- Monthly Feast – November
- Cox's Bazar Tour
- Mess Annual Celebration

Admin বা অনুমোদিত ব্যক্তি Album তৈরি, Edit, Delete এবং Media Upload করতে পারবে।

Gallery Public Website থেকে দেখা যাবে।

# 7. Contact Page

Contact Page-এ মেসের সঙ্গে যোগাযোগ করার প্রয়োজনীয় তথ্য থাকবে।

### 7.1 Contact Information

- Mess Name
- Mess Address
- Mess Owner Contact
- Mess Monitor Contact
- Online Manager Contact
- Development Manager Contact
- Location / Google Map

### 7.2 Contact Form

যেকোনো ব্যক্তি মেসের সঙ্গে যোগাযোগ করার জন্য Form পূরণ করতে পারবে।

### 7.3 New Member Application

নতুন কেউ মেসে থাকতে চাইলে Application করতে পারবে।

Application Form-এ থাকবে:

- Full Name
- Home Address
- Phone Number
- WhatsApp Number
- Email
- Intended Joining Date / Month
- Other Contact Information
- Message

Admin বা অনুমোদিত Manager Backend থেকে Application দেখতে ও Manage করতে পারবে।

# 8. Authentication & User Accounts

প্রত্যেক সদস্যের নিজস্ব Account থাকবে।

সম্ভাব্য Login Method:

- Google Login
- Facebook Login
- Email and Password

একজন User-এর Authentication Account-এর সঙ্গে তার Member Profile সংযুক্ত থাকবে।

Admin নতুন Member Profile তৈরি করতে পারবে এবং প্রয়োজন অনুযায়ী User Account-এর সঙ্গে Link করতে পারবে।

প্রত্যেক User Login করার পরে নিজের Role অনুযায়ী Dashboard পাবে।

# 9. User Roles & Management

সিস্টেমে একাধিক Admin Account থাকতে পারবে।

প্রধান Role:

### 9.1 Admin

Admin-এর Full System Access থাকবে।

Admin পারবে:

- Member Management
- Manager Assignment
- Meal Management
- Market Management
- Toilet Cleaning Management
- Accounting Management
- Room Management
- Bill Management
- Development Fund Management
- Gallery Management
- Notice Management
- Reports
- Historical Data Editing
- Invoice Management
- System Settings

Admin প্রয়োজন অনুযায়ী যেকোনো পুরোনো হিসাব সংশোধন করতে পারবে।

### 9.2 Mess Monitor

মেসের সামগ্রিক কার্যক্রম পর্যবেক্ষণ করবে।

Monitor-এর Permission Admin-এর মাধ্যমে নির্ধারণ করা যাবে। প্রয়োজন অনুযায়ী বিস্তৃত Operational Access থাকবে।

### 9.3 Online Manager

মেসের টাকা সংগ্রহ, জমা, খরচ ও আর্থিক লেনদেনের দায়িত্ব পালন করবে।

তার নিজস্ব Cashbook এবং Accounting Profile থাকবে।

### 9.4 Monthly Meal Manager

প্রতি মাসে একজন Meal Manager দায়িত্ব পালন করবে।

তার প্রধান দায়িত্ব:

- Daily Meal Entry
- Monthly Meal Sheet
- Market Duty Management
- Market Expense Entry
- Meal Rate Calculation
- Meal-related Expenses
- Monthly Meal Ledger
- Monthly Closing

### 9.5 Development Manager

Development Fee এবং Development Fund পরিচালনা করবে।

### 9.6 General Member

সাধারণ সদস্য নিজের তথ্য ও হিসাব দেখতে পারবে।

প্রয়োজন অনুযায়ী নিজের Profile-এর অনুমোদিত তথ্য পরিবর্তন করতে পারবে।

নিজের দায়িত্বের কাজ সম্পন্ন হয়েছে কি না সেটি Mark করতে পারবে।

# 10. Individual Member Dashboard

প্রত্যেক সদস্যের একটি Personal Dashboard থাকবে।

এটি তার নিজের মেসের সম্পূর্ণ আর্থিক ও কার্যক্রমের হিসাব দেখাবে।

### 10.1 Financial Summary

- Current Balance
- Opening Balance
- Total Deposit
- Total Expense
- Meal Cost
- Room Rent
- Electricity Bill
- Gas Bill
- Other Shared Bills
- Development Fee
- Fine
- Other Individual Charges
- Closing Balance

### 10.2 Meal History

- প্রতিদিনের Meal Count
- Lunch Count
- Dinner Count
- Half Meal
- Monthly Total Meal
- Fixed Meal Count
- Meal Rate
- Total Meal Cost

### 10.3 Monthly History

সদস্য আগের মাসগুলোর হিসাব দেখতে পারবে।

উদাহরণ:

- October Total Expense
- November Total Expense
- October Total Meal
- November Total Meal
- Monthly Deposits
- Monthly Balance
- Previous Invoices

### 10.4 Rice Account

সদস্য কত চাল খেয়েছে, কত চাল জমা আছে অথবা চালের জন্য কত টাকা জমা দিয়েছে তা দেখতে পারবে।

### 10.5 Personal Duties

- Upcoming Market Duty
- Completed Market Duty
- Upcoming Toilet Cleaning
- Completed Toilet Cleaning
- Missed Duties

### 10.6 Invoice & Statements

প্রত্যেক সদস্য নিজের মাসিক Invoice দেখতে ও PDF Download করতে পারবে।

# 11. Member Management

Admin বা অনুমোদিত Manager নতুন Member Profile তৈরি করতে পারবে।

Member Profile-এ থাকবে:

- Full Name
- Profile Photo
- NID Photo
- Home Address
- Phone Number
- Email
- WhatsApp
- Education
- Current Institution / Job
- Joining Date
- Leaving Date
- Member Status
- Assigned Room
- Monthly Room Rent

### 11.1 Active & Past Member

Member Status:

- Active
- Past

কেউ মেস ছেড়ে চলে গেলে তাকে Past হিসেবে Mark করা হবে।

তার পুরোনো তথ্য, হিসাব, Deposit, Meal History ও Invoice সংরক্ষিত থাকবে।

Past Member ভবিষ্যতের নতুন Duty Assignment-এ অন্তর্ভুক্ত হবে না।

### 11.2 Member Profile Update

সদস্য নিজের Profile-এর অনুমোদিত তথ্য পরিবর্তন করতে পারবে।

Sensitive Information যেমন NID শুধু Authorized Admin দেখতে পারবে।

# 12. Room Management

মেসের প্রতিটি রুমের জন্য আলাদা Management System থাকবে।

প্রতিটি Room-এর তথ্য:

- Room Number
- Monthly Rent
- Room Capacity
- Total Beds
- Occupied Beds
- Available Beds
- Assigned Members

প্রত্যেক Member-এর সঙ্গে তার Room Assignment যুক্ত থাকবে।

### 12.1 Room Change

কোনো সদস্য এক রুম থেকে অন্য রুমে গেলে সেই তথ্য সংরক্ষিত থাকবে।

### 12.2 Room Rent Change

রুমের ভাড়া পরিবর্তন করা যাবে।

তবে পুরোনো মাসের ভাড়া পরিবর্তন করা যাবে না।

প্রতিটি Rent Change-এর Effective Date বা Month থাকবে।

Member-এর ব্যক্তিগত হিসাবেও তার নির্দিষ্ট মাসের Room Rent প্রদর্শিত হবে।

# 13. Meal Management System

মেসের দৈনন্দিন Meal Management হবে এই সফটওয়্যারের অন্যতম প্রধান অংশ।

সাধারণত প্রতিদিন দুই বেলা Meal থাকবে:

- Lunch
- Dinner

প্রত্যেক সদস্য প্রতিদিন কত Meal খেয়েছে তা Record করা হবে।

### 13.1 Meal Count

সম্ভাব্য Meal Value:

- 0
- 0.5
- 1
- 1.5
- 2

প্রয়োজন অনুযায়ী Lunch ও Dinner আলাদাভাবে Record করা যাবে।

### 13.2 Daily Meal Entry

Meal Manager প্রতিদিন প্রত্যেক সদস্যের Meal Count Entry বা Edit করতে পারবে।

প্রতিদিনের Meal Sheet থাকবে।

### 13.3 Monthly Meal Sheet

প্রতিটি মাসের জন্য আলাদা Meal Sheet থাকবে।

এখানে দেখা যাবে:

- Member Name
- Daily Meal Count
- Lunch
- Dinner
- Monthly Total Meal
- Fixed Meal
- Meal Rate
- Total Meal Cost

### 13.4 Fixed Meal Rule

প্রাথমিক সিদ্ধান্ত:

কোনো সদস্যের মাসিক Meal Count ১৪টির কম হলে তার হিসাব ১৪টি Meal হিসেবে গণনা হবে।

উদাহরণ:

- ৫ Meal → ১৪ Meal হিসেবে Bill
- ১০ Meal → ১৪ Meal হিসেবে Bill
- ১৩ Meal → ১৪ Meal হিসেবে Bill
- ১৪ Meal → ১৪ Meal
- ১৮ Meal → ১৮ Meal

এই নিয়মের প্রয়োগ এবং বিশেষ পরিস্থিতির ব্যতিক্রম পরবর্তীতে আরও বিস্তারিতভাবে নির্ধারণ করা যাবে।

### 13.5 Meal Rate Calculation

প্রাসঙ্গিক মোট Meal Expense এবং মোট Billable Meal-এর ভিত্তিতে Meal Rate নির্ধারণ হবে।

প্রাথমিক ধারণা:

Meal Rate = Eligible Meal Expenses ÷ Total Billable Meals

Member Meal Cost = Billable Meals × Meal Rate

Meal Expense-এর কোন কোন Category Meal Rate-এর মধ্যে অন্তর্ভুক্ত হবে, তা পরবর্তীতে নির্দিষ্ট করতে হবে।

### 13.6 Monthly Meal Closing

Meal Manager মাসের হিসাব সম্পন্ন করে Closing করতে পারবে।

Closing করার পরে:

- ওই মাসের হিসাব Final হবে।
- Meal Manager ওই মাসের তথ্য আর Edit করতে পারবে না।
- Admin প্রয়োজন অনুযায়ী Edit বা Reopen করতে পারবে।
- সংশোধন হলে নতুন Invoice Version তৈরি হবে।
- আগের Invoice সংরক্ষিত থাকবে।

# 14. Market & Grocery Management

প্রতিদিনের বাজারের দায়িত্ব ও বাজারের হিসাব পরিচালনার জন্য আলাদা Module থাকবে।

### 14.1 Market Duty Assignment

প্রতিদিন একজন বা একাধিক সদস্যকে বাজারের দায়িত্ব দেওয়া যাবে।

প্রতিটি Assignment-এ থাকবে:

- Market Date
- Assigned Member
- Grocery List
- Expected Budget
- Actual Expense
- Meal Count
- Lunch / Dinner Distribution
- Assignment Status
- Receipt / Photo
- Completion Date
- Manager Approval

### 14.2 Market Duty Rotation

প্রত্যেক সদস্যকে মাসে মোটামুটি এক বা দুইবার বাজারের দায়িত্ব দেওয়া হবে।

বণ্টনটি Fair Rotation System-এর মাধ্যমে পরিচালিত হবে।

প্রাথমিক ধারণা:

- আগের মাসে কেউ একবার বাজার করলে পরের মাসে তাকে দুইবার দেওয়া যেতে পারে।
- আগের মাসে কেউ দুইবার বাজার করলে পরের মাসে তাকে একবার দেওয়া যেতে পারে।

চূড়ান্ত Rotation Algorithm পরে নির্ধারণ করা হবে।

### 14.3 Market Completion

যে সদস্য বাজার করবে, সে বাজার সম্পন্ন হওয়ার পরে:

- বাজারের Actual Amount Entry করবে।
- প্রয়োজন হলে Receipt Upload করবে।
- Assignment Complete Mark করবে।

Meal Manager বা Authorized Manager তথ্য যাচাই করতে পারবে।

বাজারের খরচ স্বয়ংক্রিয়ভাবে Monthly Market Expense ও Accounting-এ যুক্ত হবে।

### 14.4 Member Dashboard Integration

যাকে বাজারের দায়িত্ব দেওয়া হবে, তার Personal Dashboard-এ সেটি স্বয়ংক্রিয়ভাবে দেখাবে।

সেখানে থাকবে:

- Market Date
- Assigned Grocery Items
- Budget
- Status
- Completion Information

### 14.5 Market Grocery List

Admin বা Meal Manager Grocery Item List Manage করতে পারবে।

এখানে Item Name, Quantity, Estimated Price এবং প্রয়োজনীয় অন্যান্য তথ্য থাকবে।

প্রতিদিনের বাজারের তালিকা আলাদা হতে পারবে।

### 14.6 Weekly Grocery & Meal Planning

মেসের Grocery List-এর ভিত্তিতে ৭ দিনের একটি Rotating Meal Plan তৈরি করার ব্যবস্থা থাকবে।

Meal Plan-এ থাকবে:

- Day
- Lunch Menu
- Dinner Menu
- Grocery Items
- Quantity
- Estimated Cost
- Estimated Calories

Menu এমনভাবে সাজানো হবে যাতে পরপর দুই দিন একই Main Food না থাকে।

একই খাবার কয়েক দিন পর আবার আসতে পারবে।

Manager প্রতিদিনের Menu, Grocery Items ও Assignment পরিবর্তন করতে পারবে।

### 14.7 Feast Grocery List

সাধারণ বাজারের পাশাপাশি Feast-এর জন্য আলাদা Grocery List থাকবে।

সাধারণত প্রতি মাসের ১৪ তারিখে Feast হতে পারে।

তবে Feast Date, Menu, Grocery List, Budget ও Participant সংখ্যা Backend থেকে পরিবর্তনযোগ্য হবে।

# 15. Toilet Cleaning Management

মেসের তিনটি টয়লেট পরিষ্কারের জন্য আলাদা Duty Management থাকবে।

### 15.1 Weekly Cleaning Schedule

প্রতি সপ্তাহে তিনজন সদস্যকে তিনটি টয়লেটের দায়িত্ব দেওয়া হবে।

উদাহরণ:

- Toilet 1 → Member A
- Toilet 2 → Member B
- Toilet 3 → Member C

যদি ১৮ জন Active Member থাকে, তাহলে প্রত্যেকে আনুমানিক প্রতি ছয় সপ্তাহে একবার দায়িত্ব পেতে পারে।

এটি Rotation System-এর মাধ্যমে পরিচালিত হবে।

### 15.2 Assignment Information

প্রতিটি Assignment-এ থাকবে:

- Assigned Member
- Toilet Number
- Cleaning Date
- Status
- Completion Date
- Completed By

### 15.3 Completion System

সদস্য নিজের Dashboard থেকে Cleaning Complete Mark করতে পারবে।

প্রয়োজনে Toilet Number Select করে Completion Update করতে পারবে।

Manager বা Admin-ও Completion Update করতে পারবে।

### 15.4 Missed Duty

নির্ধারিত তারিখ পার হয়ে গেলে যদি কাজ সম্পন্ন না হয়, তাহলে সেটি Missed বা Pending হিসেবে দেখাবে।

### 15.5 Reassignment

কোনো সদস্য দায়িত্ব পালন করতে না পারলে Manager অন্য সদস্যকে দায়িত্ব দিতে পারবে।

পুরোনো Assignment Delete না করে Reassignment History রাখা হবে।

নতুন সদস্যের Dashboard-এ নতুন দায়িত্ব স্বয়ংক্রিয়ভাবে যুক্ত হবে।

Past Member-দের নতুন Cleaning Duty দেওয়া যাবে না।

### 15.6 Upcoming Schedule

Homepage ও Member Dashboard-এ Upcoming Cleaning Schedule দেখা যাবে।

# 16. Online Manager Accounting System

Online Manager-এর জন্য আলাদা Accounting Profile এবং Cashbook থাকবে।

প্রত্যেক Online Manager-এর দায়িত্ব পালনের সময়ের সম্পূর্ণ আর্থিক হিসাব সংরক্ষিত হবে।

### 16.1 Manager Profile

প্রতিটি Online Manager-এর Profile-এ থাকবে:

- Name
- Profile Photo
- Designation
- Starting Date
- Ending Date
- Current / Previous Status

### 16.2 Collection Records

Online Manager কার কাছ থেকে কত টাকা সংগ্রহ করেছে তার হিসাব থাকবে।

প্রতিটি Collection Record-এ:

- Member Name
- Amount
- Collection Date
- Payment Method
- Purpose
- Receipt / Proof
- Collected By

### 16.3 Expense Records

Online Manager কোন খাতে কত টাকা খরচ করেছে তা সংরক্ষণ করা হবে।

প্রতিটি Expense-এ থাকবে:

- Expense Category
- Amount
- Date
- Description
- Receipt / Proof
- Approved By

### 16.4 Cash Balance

Online Manager-এর হিসাব:

- Opening Balance
- Total Collection
- Total Received
- Total Expense
- Remaining Balance
- Handover Amount

তার Profile থেকেই পুরো হিসাব দেখা যাবে।

### 16.5 Manager Handover

একজন Online Manager দায়িত্ব শেষ করলে পরবর্তী Online Manager-কে অবশিষ্ট টাকা Handover করবে।

উদাহরণ:

Previous Manager-এর Remaining Balance = ৳18,000

Verified Handover = ৳18,000

New Manager-এর Opening Balance = ৳18,000

নতুন Manager-এর Accounting Profile আগের Manager-এর Verified Handover Amount থেকে শুরু হবে।

Handover-এর ক্ষেত্রে উভয় Manager-এর তথ্য, তারিখ, Amount এবং Verification সংরক্ষণ করতে হবে।

# 17. Meal Manager Accounting & History

প্রত্যেক মাসে আলাদা Meal Manager থাকবে।

প্রতিটি Meal Manager-এর দায়িত্ব পালনের সময়ের তথ্য সংরক্ষণ করা হবে।

তার Profile-এ দেখা যাবে:

- দায়িত্বের মাস
- দায়িত্ব শুরুর তারিখ
- দায়িত্ব শেষের তারিখ
- Meal Records
- Market Records
- Market Expenses
- Monthly Meal Sheet
- Monthly Closing Status
- Invoice History
- অন্যান্য দায়িত্বের History

Current Meal Manager সবার উপরে থাকবে এবং Previous Meal Manager-রা নিচে থাকবে।

আগের মাসের Meal Ledger-ও নির্ধারিত Edit Window-এর মধ্যে সংশোধন করা যাবে।

# 18. Development Fund Management

নতুন সদস্যদের Development Fee এবং মেসের উন্নয়নমূলক কাজের জন্য আলাদা Development Fund থাকবে।

### 18.1 Development Fee

নতুন সদস্য মেসে যোগ দেওয়ার সময় নির্ধারিত Development Fee জমা দেবে।

Fee Amount Backend থেকে নির্ধারণ করা যাবে।

### 18.2 Development Fund Records

Fund-এ থাকবে:

- Opening Balance
- Total Received
- New Member Development Fees
- Other Contributions
- Total Expenses
- Remaining Balance

### 18.3 Fund Expenses

Development Fund থেকে বিভিন্ন কাজে টাকা খরচ করা যাবে।

যেমন:

- Room Repair
- Furniture Purchase
- Equipment Purchase
- Maintenance
- Improvement Work
- Other Development Activities

প্রতিটি Expense-এর Receipt, Date, Amount ও Description সংরক্ষিত থাকবে।

Development Manager Fund পরিচালনা করবে এবং Admin Full Access পাবে।

# 19. Central Accounting & Monthly Financial Management

সিস্টেমের একটি Centralized Accounting System থাকবে।

প্রত্যেক সদস্যের মাসিক হিসাব এক জায়গায় পাওয়া যাবে।

### 19.1 Member Monthly Account

প্রত্যেক সদস্যের Monthly Statement-এ থাকবে:

1. Opening Balance
2. Previous Month Balance
3. Total Deposits
4. Meal Count
5. Meal Rate
6. Meal Cost
7. Room Rent
8. Electricity Bill
9. Gas Bill
10. Water Bill
11. Internet Bill
12. Other Shared Expenses
13. Development Fee
14. Fine
15. Individual Charges
16. Total Expense
17. Total Paid
18. Closing Balance

### 19.2 Balance Convention

প্রাথমিক সিদ্ধান্ত:

- Positive / Green Balance = সদস্যের টাকা ম্যানেজারের কাছে জমা আছে; অর্থাৎ ম্যানেজার সদস্যের কাছে দায়বদ্ধ।
- Negative / Red Balance = সদস্যের ম্যানেজারকে টাকা দিতে হবে।
- Zero = কোনো বকেয়া বা অতিরিক্ত জমা নেই।

### 19.3 Monthly Carry Forward

এক মাসের Closing Balance পরের মাসের Opening Balance হিসেবে যুক্ত হবে।

উদাহরণ:

October Closing Balance → November Opening Balance

### 19.4 Transaction History

প্রতিটি Deposit, Expense, Adjustment ও Payment-এর আলাদা Transaction Record থাকবে।

শুধু Balance Number পরিবর্তন করে হিসাব সংশোধন করা যাবে না। সংশোধনের জন্য প্রয়োজনীয় Adjustment Transaction রাখতে হবে।

### 19.5 Monthly Invoice

প্রত্যেক সদস্যের জন্য মাসিক Invoice তৈরি হবে।

Invoice-এ থাকবে:

- Member Information
- Billing Month
- Opening Balance
- Meal Information
- Meal Rate
- Room Rent
- Shared Bills
- Other Expenses
- Deposits
- Total Expense
- Closing Balance
- Payment Status

Invoice PDF হিসেবে Download ও Print করা যাবে।

# 20. Invoice Version & History Management

প্রত্যেক মাসের হিসাব সম্পূর্ণ হওয়ার পরে Invoice Generate হবে।

পরবর্তীতে কোনো হিসাব সংশোধন হলে আগের Invoice পরিবর্তন করা যাবে না।

উদাহরণ:

- Invoice Version 1 — Original
- Invoice Version 2 — Revised
- Invoice Version 3 — Further Revised

প্রতিটি Version-এর সঙ্গে থাকবে:

- Invoice Number
- Version Number
- Generated Date
- Generated By
- সংশোধনের কারণ
- সংশোধিত তথ্য
- সংশ্লিষ্ট মাস

আগের Invoice অপরিবর্তিত থাকবে এবং নতুন Revision-এর জন্য নতুন Invoice Generate হবে।

# 21. Manager Editing Rules & Monthly Closing

প্রাথমিক সিদ্ধান্ত অনুযায়ী Manager-এর Edit Permission সময়সীমা নির্ভর হবে।

### 21.1 Manager Edit Window

বর্তমান মাস এবং তার ঠিক আগের মাসের হিসাব Manager Edit করতে পারবে।

উদাহরণ:

বর্তমান মাস November হলে:

- November: অনুমোদিত তথ্য Edit করা যাবে।
- October: অনুমোদিত তথ্য Edit করা যাবে।
- September ও তার আগের মাস: Manager-এর জন্য Locked থাকবে।

### 21.2 Monthly Closing

Manager কোনো মাসের হিসাব Complete / Done / Closing করলে:

- সেই মাসের হিসাব Final হবে।
- সংশ্লিষ্ট Manager আর সেই মাসের তথ্য Edit করতে পারবে না।
- Admin প্রয়োজন অনুযায়ী Edit করতে পারবে।
- Admin Reopen করতে পারবে।
- সংশোধনের পরে নতুন Invoice Version তৈরি হবে।

### 21.3 Admin Permission

Admin যেকোনো মাসের হিসাব দেখতে, Edit করতে, Reopen করতে এবং প্রয়োজন অনুযায়ী Adjustment করতে পারবে।

এই নিয়মগুলো ভবিষ্যতে Backend থেকে Configurable করার সুযোগ রাখতে হবে।

# 22. Electricity & Other Shared Bills

মেসের বিদ্যুৎ ও অন্যান্য Shared Bills-এর হিসাব আলাদাভাবে সংরক্ষণ করা হবে।

প্রাথমিক সিদ্ধান্ত:

**সব Active Member-এর মধ্যে সমানভাবে ভাগ হবে।**

Formula:

Shared Bill per Member = Total Bill ÷ Total Active Members

### 22.1 Electricity Bill Management

প্রতিটি মাসের জন্য বিদ্যুৎ বিল Record থাকবে।

তথ্য:

- Billing Month
- Bill Amount
- Bill Image
- Due Date
- Payment Date
- Paid / Unpaid Status
- Uploaded By

Homepage-এ সর্বশেষ বিদ্যুৎ বিল দেখানো হবে।

নতুন Bill Upload হলে সেটি Current Bill হিসেবে দেখাবে।

### 22.2 Other Bills & Expenses

অন্যান্য খরচের মধ্যে থাকবে:

- Gas
- Water
- Internet
- Coal / Wood
- Soap
- Harpic
- Vim
- Toilet Cleaner
- Cleaning Supplies
- Other Utilities
- Miscellaneous Expenses

প্রয়োজনে নতুন Category তৈরি করা যাবে।

প্রতিটি Expense-এর Amount, Date, Category, Description ও Receipt রাখা যাবে।

# 23. Rice Inventory & Consumption Management

মেসের চালের হিসাবের জন্য আলাদা Module থাকবে।

এখানে চালের জমা, ব্যবহার ও অবশিষ্ট পরিমাণের হিসাব রাখা হবে।

সম্ভাব্য তথ্য:

- Opening Rice Stock
- Rice Deposited
- Rice Consumed
- Member-wise Rice Consumption
- Remaining Rice Stock
- Rice-related Cash Deposit
- Member-wise Rice Balance

কোন সদস্য কত চাল ব্যবহার করেছে এবং তার চালের হিসাবে কত অবশিষ্ট আছে তা দেখা যাবে।

চালের পরিমাণ ও চালের জন্য জমা দেওয়া টাকার হিসাব আলাদাভাবে সংরক্ষণ করা হবে।

# 24. Feast & Special Meal Management

প্রতি মাসের Feast-এর জন্য আলাদা Management System থাকবে।

Feast Date সাধারণত মাসের ১৪ তারিখ হতে পারে, তবে Date Configurable হবে।

প্রতিটি Feast-এ থাকবে:

- Feast Title
- Date
- Menu
- Grocery List
- Estimated Budget
- Actual Expense
- Participant List
- Member-wise Contribution
- Expense Details
- Photos / Gallery Album

Feast-এর খরচ সাধারণ Meal Accounting থেকে আলাদা রাখা হবে কি না, সেটি পরবর্তীতে নির্ধারণ করতে হবে।

# 25. Notice & Notification System

সিস্টেমে Notification Management থাকবে।

### 25.1 Notice

Admin বা অনুমোদিত Manager Notice প্রকাশ করতে পারবে।

Notice-এ থাকবে:

- Title
- Description
- Date
- Priority
- Expiration Date
- Published By

### 25.2 Notifications

সম্ভাব্য Notification:

- Market Duty Reminder
- Toilet Cleaning Reminder
- Payment Reminder
- Bill Due Reminder
- Monthly Invoice Available
- New Notice
- Feast Announcement
- Manager Assignment
- Other Important Updates

Notification In-App এবং Email-এর মাধ্যমে পাঠানোর ব্যবস্থা থাকবে।

# 26. Reports & Analytics

Admin ও অনুমোদিত Manager বিভিন্ন ধরনের Report তৈরি করতে পারবে।

সম্ভাব্য Report:

- Daily Meal Report
- Monthly Meal Report
- Member-wise Meal Report
- Daily Market Expense
- Monthly Market Expense
- Member-wise Deposit
- Monthly Financial Statement
- Electricity Bill History
- Room Rent Report
- Development Fund Report
- Online Manager Cashbook
- Manager Handover Report
- Toilet Cleaning History
- Market Duty History
- Rice Consumption Report
- Total Expense Report
- Monthly Collection Report

Report PDF, Excel, CSV এবং Print Format-এ Export করার ব্যবস্থা থাকবে।

# 27. Global Activity Log & Audit History

সিস্টেমের প্রতিটি গুরুত্বপূর্ণ পরিবর্তনের History সংরক্ষিত থাকবে।

যেমন:

- কে Meal Count পরিবর্তন করেছে
- কে Market Expense পরিবর্তন করেছে
- কে Deposit Entry করেছে
- কে Bill Upload করেছে
- কে Member Profile পরিবর্তন করেছে
- কে Room Rent পরিবর্তন করেছে
- কে Invoice Generate করেছে
- কে Invoice Revise করেছে
- কে Monthly Closing করেছে
- কে পুরোনো হিসাব Reopen করেছে
- কে Manager Handover করেছে

প্রতিটি Log-এ থাকবে:

- User
- Action
- Date & Time
- Previous Value
- New Value
- Reason / Description

পুরোনো হিসাবের পরিবর্তন যেন গোপনে করা না যায়, সেটি নিশ্চিত করতে হবে।

# 28. Data Connection & Automation

সিস্টেমের প্রতিটি Module পরস্পরের সঙ্গে Connected থাকবে।

উদাহরণ:

**Market Assignment:**

Admin বা Meal Manager কোনো সদস্যকে Market Duty দিলে সেটি স্বয়ংক্রিয়ভাবে:

- Market Schedule-এ যুক্ত হবে।
- Member Dashboard-এ দেখাবে।
- সংশ্লিষ্ট Date-এর Market List দেখাবে।
- Reminder পাঠানোর ব্যবস্থা থাকবে।

**Toilet Cleaning Assignment:**

কোনো সদস্যকে Toilet Cleaning Duty দিলে:

- তার Dashboard-এ Assignment দেখাবে।
- Homepage-এ Upcoming Schedule-এ দেখাবে।
- Reminder যাবে।
- Complete করলে Status Update হবে।
- Missed হলে History-তে থাকবে।

**Deposit Entry:**

Online Manager কোনো সদস্যের টাকা গ্রহণ করলে:

- Member Account Update হবে।
- Online Manager Cashbook Update হবে।
- Central Accounting Update হবে।
- Transaction History তৈরি হবে।

**Meal Entry:**

Meal Manager Daily Meal Entry করলে:

- Member Dashboard Update হবে।
- Monthly Meal Sheet Update হবে।
- Monthly Bill Calculation Update হবে।

**Invoice Generation:**

Monthly Closing হলে:

- Member Statement তৈরি হবে।
- Invoice Generate হবে।
- Invoice History সংরক্ষিত হবে।

# 29. Design & User Experience Expectations

ওয়েবসাইট এবং Software Dashboard উভয়ই Modern, Clean, Professional ও User-Friendly হতে হবে।

### Public Website Design

- Modern UI
- Attractive Hero Section
- Clean Typography
- Professional Color Palette
- Responsive Layout
- Smooth Navigation
- Beautiful Gallery
- Interactive Elements
- Proper Mobile Experience

### Dashboard Design

- Modern Admin Dashboard
- Clean Sidebar Navigation
- Summary Cards
- Data Tables
- Search & Filters
- Charts & Statistics
- Responsive Tables
- Clear Status Indicators
- Easy Data Entry Forms
- User-friendly Accounting Interface

### Responsive Design

Desktop, Tablet ও Mobile—সব ডিভাইসে সুন্দরভাবে কাজ করতে হবে।

বিশেষভাবে Mobile Dashboard ব্যবহার সহজ হতে হবে, কারণ সদস্যরা অধিকাংশ সময় মোবাইল থেকেই তাদের হিসাব দেখবে।

# 30. Flexibility & Future Improvements

সিস্টেমটি এমনভাবে পরিকল্পনা করতে চাই, যাতে ভবিষ্যতে নতুন Feature যুক্ত করা যায়।

সম্ভাব্য Flexible Settings:

- Meal Rules
- Fixed Meal Count
- Meal Rate Calculation
- Market Rotation
- Toilet Cleaning Rotation
- Room Rent
- Shared Bill Calculation
- Manager Permissions
- Manager Edit Window
- Monthly Closing Rules
- Invoice Rules
- Notification Settings
- Feast Date
- Grocery List
- Expense Categories

কোনো নিয়ম পরিবর্তনের জন্য যেন পুরো সফটওয়্যার নতুন করে তৈরি করতে না হয়।

# 31. Important Initial Business Decisions

এখন পর্যন্ত যেসব Business Rules নির্ধারণ করা হয়েছে:

| বিষয় | প্রাথমিক সিদ্ধান্ত |
|---|---|
| Fixed Meal | ১৪টির কম হলে ১৪টি Meal হিসেবে হিসাব হবে |
| Electricity Bill | সব Active Member-এর মধ্যে সমান ভাগ |
| Other Shared Bills | সব Active Member-এর মধ্যে সমান ভাগ |
| Cook Salary | নির্দিষ্ট অন্য নিয়ম; বিস্তারিত পরে নির্ধারণ হবে |
| Monthly Closing | Manager Closing করলে Final হবে |
| Manager Editing | Current Month ও Previous Month-এর Edit Window |
| Admin Editing | সব মাসের Full Access |
| Invoice | প্রতিটি Revision-এর আলাদা Version থাকবে |
| Manager Handover | নতুন Manager-এর Opening Balance হবে Verified Handover Amount |
| Current Manager Display | Current Manager সবার উপরে, Previous Managers নিচে |
| Past Member | ভবিষ্যতের নতুন Duty Assignment-এ অন্তর্ভুক্ত হবে না |
| Member Balance | Positive = Member-এর টাকা Manager-এর কাছে জমা; Negative = Member-এর বকেয়া |

# 32. Items That Still Need Further Decisions

নিচের বিষয়গুলো এখনো পুরোপুরি নির্ধারিত হয়নি। এগুলো পরবর্তী Idea Improvement ও Requirement Finalization-এর সময় ঠিক করতে হবে।

### Accounting

1. Cook-এর বেতন কীভাবে ভাগ হবে?
2. Feast-এর খরচ কারা বহন করবে?
3. Meal Rate-এর মধ্যে কোন কোন Expense অন্তর্ভুক্ত হবে?
4. Member Joining বা Leaving-এর মাসে কীভাবে Bill হবে?
5. Shared Bill-এর ক্ষেত্রে Active Member গণনার Cut-off Date কী হবে?
6. Member-এর Advance Payment কীভাবে পরবর্তী মাসে Carry Forward হবে?
7. Rice Consumption-এর হিসাব কি শুধু পরিমাণে হবে, নাকি টাকার হিসাবও যুক্ত থাকবে?

### Meal Management

8. Lunch ও Dinner-এর Meal Count আলাদা Entry হবে কি না?
9. Fixed Meal Rule-এর বিশেষ কোনো ব্যতিক্রম থাকবে কি?
10. Meal Manager Closing করার আগে কোন কোন তথ্য যাচাই করতে হবে?
11. Feast-এর Meal কি সাধারণ Meal Sheet-এর সঙ্গে যুক্ত হবে, নাকি আলাদা থাকবে?

### Market Management

12. Grocery List-এর Final Item ও Quantity কীভাবে নির্ধারিত হবে?
13. Market Duty Rotation-এর চূড়ান্ত Algorithm কী হবে?
14. একজন সদস্য বাজারের দায়িত্বে না গেলে কীভাবে Replacement হবে?
15. Market Expense-এর Receipt বাধ্যতামূলক হবে কি না?

### Manager Management

16. Online Manager-এর Handover কে Verify করবে?
17. Meal Manager-এর Closing-এর পরে Admin কি Reopen করতে পারবে?
18. Manager Edit Window কি সব Role-এর জন্য একই হবে, নাকি Role অনুযায়ী আলাদা হবে?
19. একজন Manager একাধিক মাস দায়িত্ব পালন করতে পারবে কি না?

### Other Features

20. Member কি নিজের Payment Online করতে পারবে?
21. Gallery-তে Member-রা নিজেরাও ছবি Upload করতে পারবে কি না?
22. Application Approval Workflow কেমন হবে?
23. In-App Notification ছাড়াও SMS বা WhatsApp Notification প্রয়োজন হবে কি না?
24. মেসে একাধিক Mess বা Branch পরিচালনার প্রয়োজন হবে কি না?

---

# 33. Overall Vision

আমার মূল উদ্দেশ্য হলো একটি পূর্ণাঙ্গ, সুন্দর, আধুনিক এবং নির্ভরযোগ্য Smart Mess Management System তৈরি করা।

এটি শুধু একটি Website হবে না; বরং একটি সম্পূর্ণ Digital Mess Management Platform হবে।

যেখানে:

- Public Website থাকবে।
- প্রত্যেক সদস্যের Personal Dashboard থাকবে।
- প্রত্যেক Manager-এর নিজস্ব Dashboard থাকবে।
- Admin সম্পূর্ণ সিস্টেম পরিচালনা করতে পারবে।
- দৈনন্দিন Meal ও Market Management করা যাবে।
- সদস্যদের সমস্ত আর্থিক হিসাব স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে।
- Manager-দের Collection, Expense ও Handover History থাকবে।
- Monthly Closing ও Invoice Versioning থাকবে।
- Gallery-তে মেসের সব স্মৃতি সংরক্ষিত থাকবে।
- প্রত্যেকটি কার্যক্রমের History ও Audit Log থাকবে।
- সব তথ্য একটি Centralized System-এর সঙ্গে Connected থাকবে।

**Final Goal:** একটি এমন Smart Mess Management Platform তৈরি করা, যেখানে মেসের দৈনন্দিন পরিচালনা, সদস্যদের ব্যক্তিগত হিসাব, আর্থিক লেনদেন, দায়িত্ব বণ্টন, খাবার, বাজার, রুম, উন্নয়ন ফান্ড এবং অন্যান্য সব কার্যক্রম সম্পূর্ণ Digital ও Organizedভাবে পরিচালনা করা সম্ভব হবে।

---

# 34. বর্তমান খাতার হিসাব পদ্ধতি (Current Ledger Method) — সংযোজন

মেসের বর্তমান হাতে লেখা মাসিক খাতা থেকে নেওয়া নিয়ম। খাতার ছবি: `docs/ledger-photos/`। Excel রূপ: `excel/mess-monthly-hisab-template.xlsx` (নমুনা ডেটাসহ: `excel/mess-monthly-hisab-sample.xlsx`)।

### 34.1 মাসিক খাতার অংশ

1. **জমা হিসাব** — কে, কত তারিখে, কত টাকা ও কত পট চাল জমা দিল। একজন সদস্য এক মাসে একাধিকবার জমা দিতে পারে। এটি মিল ম্যানেজার দেখাশোনা করবে।
2. **বাজার তালিকা/খরচ** — তারিখ, বাজারকারী, ওই বাজারে দুপুরে ও রাতে কয়টা মিল চলবে, কত টাকা দেওয়া হলো, কত টাকার বাজার হলো; নিচে সর্বমোট বাজার খরচ।
3. **মিলের হিসাব** — সদস্য × তারিখ (১–৩১) গ্রিড, প্রত্যেকের মাসিক মোট ও সবার সর্বমোট।
4. **চালের হিসাব** — একই রকম সদস্য × তারিখ গ্রিড; কার কত পট চাল জমা, কত খরচ, কত বাকি/অতিরিক্ত।
5. **অতিরিক্ত খরচ** — খালা বিল, ওয়াইফাই বিল, বিদ্যুৎ বিল, গ্যাস/খড়ি বিল, সাবান ও অন্যান্য আনুষঙ্গিক খরচ (Paid/Unpaid সহ)।
6. **মোট (চূড়ান্ত) হিসাব** — প্রত্যেকের মোট জমা, মিল, মিল খরচ, অতিরিক্ত, জরিমানা, মোট খরচ, কম(−)/বেশি(+)।

### 34.2 মিল গণনা

- **সংশোধিত (২৮ নভেম্বর ২০২৬):** প্রতিদিন সর্বোচ্চ **১টি মিল**: **দুপুর = ½ মিল**, **রাত + সকাল = ½ মিল**।
- গেস্ট মিল: প্রতি গেস্ট প্রতি বেলায় ½ মিল; মিল এন্ট্রিতে প্রতি সদস্যের দুপুর ও রাতের গেস্ট সংখ্যা আলাদা কলামে।
- (আগের খাতায় দিনে ২ ধরা হতো; সফটওয়্যারে নতুন নিয়ম চলবে।)

### 34.3 গেস্ট মিল

- গেস্ট মিলের রেট = সাধারণ মিল রেট + **৫ টাকা** (যেমন: মিল রেট ৪৫ হলে গেস্ট মিল ৫০)।
- গেস্ট মিল মোট মিল সংখ্যায় যোগ হয় এবং যে সদস্যের গেস্ট, তার হিসাবে যোগ হয়।
- প্রাথমিক নিয়ম (পরে নিশ্চিত করতে হবে): কেউ প্রায় ৫টি গেস্ট মিল খেলে খালা বিল, খড়ি বিল, ওয়াইফাই ও কারেন্ট বিলের ভাগ আলাদাভাবে দিতে হতে পারে। আপাতত এটি ম্যানুয়ালি রাখা হবে।

### 34.4 হিসাবের সূত্র

- **মিল রেট** = মোট বাজার খরচ ÷ মোট মিল সংখ্যা (সবার মোট)।
- **মিল খরচ** = সদস্যের মোট মিল × মিল রেট।
- **ন্যূনতম মিল (Fixed Meal) চালু থাকবে** (নিশ্চিত, ২০২৬-১১-২৭): সক্রিয় সদস্য ১৪টির কম মিল খেলেও ১৪ মিলের বিল হবে; মিল রেটের ভাগফলেও এই বিলযোগ্য মিল ধরা হবে।
- **জনপ্রতি অতিরিক্ত** = মোট অতিরিক্ত খরচ ÷ সদস্য সংখ্যা।
- **মোট খরচ** = মিল খরচ + গেস্ট মিল খরচ + অতিরিক্ত ভাগ + জরিমানা।
- **ব্যালেন্স** = মোট জমা − মোট খরচ (ধনাত্মক = পাবে, ঋণাত্মক = দিবে)।
- **চাল খরচ** একইভাবে হিসাব হয় (মোট চাল ÷ মোট চাল-মিল); চাল ব্যালেন্স = চাল জমা − চাল খরচ।
- **জরিমানা** আলাদা ঘর; কাউকে জরিমানা করলে চূড়ান্ত হিসাবে যোগ হবে।

### 34.5 Export ও ভাষা

- ড্যাশবোর্ড থেকে প্রতি মাসের হিসাব **CSV, Excel ও PDF** আকারে Download করা যাবে।
- Export-এর উপরে Professional Header থাকবে: মেসের নাম ও ঠিকানা, মাস, ওই মাসের মিল ম্যানেজারের নাম, তারিখ।
- প্রাথমিক ভাষা **বাংলা**; ড্যাশবোর্ডের প্রতিটি লেবেলে বাংলার পাশাপাশি ছোট করে **English** থাকবে।

### 34.6 টয়লেট পরিষ্কারের তালিকা ও বর্তমান সদস্য

- তালিকার ফরম্যাট (`docs/toilet-cleaning.md`): **Date | T-1 | T-2 | T-3**; প্রতি সপ্তাহে একদিন (বৃহস্পতিবার), ৩টি টয়লেটে ৩ জন।
- ১৮ জন সদস্য → ৬ সপ্তাহে একবার করে সবার দায়িত্ব, তারপর একই ক্রমে আবার ঘুরবে।
- প্রতিটি দায়িত্বের অবস্থা: সম্পন্ন / বাকি / মিস / বদলি। বদলির সময় পুরোনো লাইন মুছবে না।
- **বর্তমান সদস্য তালিকা (আপাতত, পরে আপডেট হতে পারে):** Fahim, Ariful, Younus, Sagor, Nisan, Nurujjaman, Hasinur, Tonmoy, Sourov, Sabbir, Jahid, Safi, Manik, Mahir, Mujahid, Jomir, Adil, Sohag।
- মাসিক হিসাবের ফরম্যাট খাতার ছবির (`docs/ledger-photos/`) মতোই থাকবে।
