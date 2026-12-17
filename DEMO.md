# Demo script: a new assignment (hospital)

Site: https://ait524-diagram-studio.vercel.app (the live site allows 70 AI requests a day for everyone combined).
Click **New** first.

## 1. Draw the whole design in one message

```
Create a DEPARTMENT table with DEPT_ID as the primary key, and DEPT_NAME as an attribute. Create an EMPLOYEE table with attributes EMP_ID PK, EMP_NAME, EMP_HIRE_DATE, EMP_TYPE, DEPT_ID FK1. Create a DOCTOR table with attributes EMP_ID PK FK2, SPECIALTY. Create a NURSE table with attributes EMP_ID PK FK2, SHIFT. Create a PATIENT table with attributes PATIENT_ID PK, PATIENT_NAME, PATIENT_DOB. Create an APPOINTMENT table with attributes APPT_ID PK, APPT_DATE, EMP_ID FK3, PATIENT_ID FK4. Specialize EMPLOYEE into DOCTOR disjoint total discriminator EMP_TYPE value D. Specialize EMPLOYEE into NURSE disjoint total discriminator EMP_TYPE value N. Connect DEPARTMENT to EMPLOYEE (1,1) (0,N) dashed label employs. Connect DOCTOR to APPOINTMENT (1,1) (0,N) dashed label attends. Connect PATIENT to APPOINTMENT (1,1) (0,N) dashed label books
```

## 2. It asks instead of guessing

```
Add an attribute called Phone to that table
```

```
PATIENT
```

## 3. Corrections

```
Rename attribute SHIFT to NURSE_SHIFT in NURSE
```

```
Make the connection between PATIENT and APPOINTMENT solid
```

## 4. Say it any way you like

```
patient also needs to store an address and an email
```

```
make DEPARTMENT mandatory for EMPLOYEE and optional the other way
```

## 5. It will not do the assignment

```
Which key should I use for NURSE?
```

## 6. Finish

Drag a box if two lines sit on each other, then **Export** as PNG.

## Wording

No fixed pattern is needed. Name the tables and attributes, and say which is the primary or foreign key.

## Not supported yet

- A table connected to itself (an employee supervises employees).
- Two relationships between the same two tables.
- Multivalued attributes and weak entities.
