public with sharing class AppointmentController {

    /* ===============================
       SLOT WRAPPER
       =============================== */
    public class SlotWrapper{
        @AuraEnabled public Id Id;
        @AuraEnabled public String startTime;
        @AuraEnabled public String endTime;
        @AuraEnabled public Boolean isBooked;

        public SlotWrapper(Available_Slot__c s){
            Id = s.Id;
            startTime = formatTime(s.Start_Time__c);
            endTime = formatTime(s.End_Time__c);
            isBooked = s.Is_Booked__c;
        }
    }


    /* ===============================
       GET DEPARTMENTS
       =============================== */
    @AuraEnabled(cacheable=true)
    public static List<String> getDepartments(){

        Set<String> deptSet = new Set<String>();

        for(Contact c : [
            SELECT Department__c
            FROM Contact
            WHERE Department__c != null
        ]){
            deptSet.add(c.Department__c);
        }

        return new List<String>(deptSet);
    }


    /* ===============================
       GET DOCTORS
       =============================== */
    @AuraEnabled(cacheable=true)
    public static List<Contact> getDoctors(String dept){

        if(String.isBlank(dept)){
            return new List<Contact>();
        }

        return [
            SELECT Id, Name, Department__c, Description
            FROM Contact
            WHERE Department__c = :dept
        ];
    }


    /* ===============================
       GET SLOTS (FORMATTED)
       =============================== */
    @AuraEnabled
    public static List<SlotWrapper> getSlots(Id doctorId, Date selectedDate){

        if(doctorId == null || selectedDate == null){
            return new List<SlotWrapper>();
        }

        List<SlotWrapper> result = new List<SlotWrapper>();

        for(Available_Slot__c s : [
            SELECT Id, Start_Time__c, End_Time__c, Is_Booked__c
            FROM Available_Slot__c
            WHERE Doctor__c = :doctorId
            AND Date__c = :selectedDate
            ORDER BY Start_Time__c
        ]){
            result.add(new SlotWrapper(s));
        }

        return result;
    }


    /* ===============================
       BOOK APPOINTMENT
       =============================== */
    @AuraEnabled
    public static void bookAppointment(
        Id doctorId,
        Date apptDate,
        String startTime,
        String endTime,
        String fName,
        String lName,
        String email,
        String phone,
        Id slotId
    ){

        if(doctorId == null || apptDate == null || slotId == null){
            throw new AuraHandledException('Missing required data.');
        }

        Available_Slot__c slot = [
            SELECT Id, Is_Booked__c, Start_Time__c, End_Time__c
            FROM Available_Slot__c
            WHERE Id = :slotId
            LIMIT 1
        ];

        if(slot.Is_Booked__c){
            throw new AuraHandledException('This slot is already booked.');
        }


        // 🔥 Past validation
DateTime nowDT = System.now();
DateTime slotDT = DateTime.newInstance(
    apptDate,
    slot.Start_Time__c
);

if(slotDT < nowDT){
    throw new AuraHandledException('Cannot book past time slots.');
}



        /* ---- Out Patient ---- */
        insert new Out_Patient__c(
            Name = fName,
            Last_Name__c = lName,
            Email__c = email,
            Contact_Number__c = phone,
            Doctor__c = doctorId,
            Appointment_Date__c = apptDate
           // Department__c = doc.Department__c,   // ✅ Department populated
           // Time_Slot__c = timeSlot              // ✅ Time slot populated
        );

        /* ---- Appointment ---- */
        insert new Appointment__c(
            Doctor__c = doctorId,
            Appointment_Date__c = apptDate,
            Start_Time__c = slot.Start_Time__c,
            End_Time__c = slot.End_Time__c,
            Status__c = 'Booked'
        );

        /* ---- Mark Slot Booked ---- */
        slot.Is_Booked__c = true;
        update slot;

        /* ---- Email ---- */
        if(!String.isBlank(email)){
            Messaging.SingleEmailMessage mail = new Messaging.SingleEmailMessage();
            mail.setToAddresses(new String[]{email});
            mail.setSubject('Appointment Confirmation');
            mail.setPlainTextBody(
                'Hello ' + fName +
                '\n\nYour appointment is confirmed.' +
                '\nDate: ' + apptDate +
                '\nTime: ' + startTime + ' - ' + endTime +
                '\n\nThank you.'
            );
            Messaging.sendEmail(new Messaging.SingleEmailMessage[]{mail});
        }
    }


    /* ===============================
       FORMAT TIME HH:mm
       =============================== */
    private static String formatTime(Time t){

        if(t == null) return '';

        Integer h = t.hour();
        Integer m = t.minute();

        String hh = (h < 10) ? '0' + String.valueOf(h) : String.valueOf(h);
        String mm = (m < 10) ? '0' + String.valueOf(m) : String.valueOf(m);

        return hh + ':' + mm;
    }
}

