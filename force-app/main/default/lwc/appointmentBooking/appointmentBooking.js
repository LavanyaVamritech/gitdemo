import { LightningElement, track } from 'lwc';
import getDepartments from '@salesforce/apex/AppointmentController.getDepartments';
import getDoctors from '@salesforce/apex/AppointmentController.getDoctors';
import getSlots from '@salesforce/apex/AppointmentController.getSlots';
import bookAppointment from '@salesforce/apex/AppointmentController.bookAppointment';

import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import LightningConfirm from 'lightning/confirm';

export default class AppointmentBooking extends LightningElement {

@track doctors;
@track slots;
@track allDepartments=[];
@track filteredDepartments=[];

showDepartment=false;
showViewModal=false;
showBookModal=false;
showForm=false;
showSuccessModal=false;

selectedDoctor;
selectedDoctorDetails;
selectedDate;
selectedSlot;
searchKey = '';


fName; lName; email; phone;

/* LOAD */
connectedCallback(){
getDepartments().then(d=>this.allDepartments=d);
}

openDepartment(){this.showDepartment=true;}

handleDeptSearch(e){
//const key=e.target.value.toLowerCase();
this.searchKey = e.target.value;

 // 🔥 If empty → clear suggestions
    //if(!this.searchKey || this.searchKey.trim() === ''){
        //only start search after 2 characters
        if(this.searchKey.length < 2){ 
        this.filteredDepartments = [];
        return;
    }


const key=this.searchKey.toLowerCase();
this.filteredDepartments=this.allDepartments.filter(d=>d.toLowerCase().includes(key));
}






get hasDepartments(){return this.filteredDepartments.length>0;}
get today(){return new Date().toISOString().split('T')[0];}

/* SELECT DEPT */
selectDepartment(e){
const dept=e.currentTarget.dataset.name;

 // 🔥 Set input value to selected dept
    this.searchKey = dept;

this.filteredDepartments=[];
getDoctors({dept}).then(res=>this.doctors=res);
}



/* VIEW */
viewDoc(e){
const id=e.target.dataset.id;
this.selectedDoctorDetails=this.doctors.find(d=>d.Id===id);
this.showViewModal=true;
}
closeViewModal(){this.showViewModal=false;}

/* BOOK */
selectDoctor(e){
this.selectedDoctor=e.target.dataset.id;
 // 🔥 RESET
    this.selectedDate=null;
    this.slots=null;
    this.showForm=false;
    this.selectedSlot=null;
this.showBookModal=true;
}
closeBookModal()
{
    this.showBookModal=false;
    this.showForm=false;
    // 🔥 RESET
    this.selectedDate=null;
    this.slots=null;
    this.selectedSlot=null;
}


/* DATE */
handleDate(e){
this.selectedDate=e.detail.value;

getSlots({
doctorId:this.selectedDoctor,
selectedDate:this.selectedDate
}).then(res=>{
this.slots=res.map(s=>({
Id:s.Id,
label:s.startTime+' - '+s.endTime,
startTime:s.startTime,
isBooked:s.isBooked,
variant:s.isBooked?'destructive':'success',
disabled:s.isBooked
}));
});
}

/* SLOT VALIDATION */
selectSlot(e){

const id=e.target.dataset.id;
const selected=this.slots.find(s=>s.Id===id);


// 🚫 BLOCK BOOKED SLOT
if(selected.isBooked){

    this.dispatchEvent(
        new ShowToastEvent({
            title:'Unavailable',
            message:'This slot is already booked',
            variant:'error'
        })
    );

    return; // STOP
}


const now=new Date();
const selDate=new Date(this.selectedDate);

const [hh,mm]=selected.startTime.split(':');
const slotDT=new Date(selDate);
slotDT.setHours(hh,mm,0,0);

if(slotDT<now){
this.dispatchEvent(
new ShowToastEvent({
title:'Error',
message:'Cannot select past slot',
variant:'error'
})
);
return;
}

this.slots=this.slots.map(s=>{
if(!s.isBooked) s.variant='success';
if(s.Id===id){
s.variant='brand';
this.selectedSlot=s;
this.showForm=true;
}
return s;
});
}

/* FORM */
handleF(e){this.fName=e.detail.value;}
handleL(e){this.lName=e.detail.value;}
handleE(e){this.email=e.detail.value;}
handleP(e){this.phone=e.detail.value;}

/* CONFIRM */
async confirmSave(){

const result=await LightningConfirm.open({
message:'Do you want to save this appointment?',
label:'Confirm Booking',
theme:'warning'
});

if(result){
this.save();
}
}

/* SAVE */
save(){
bookAppointment({
doctorId:this.selectedDoctor,
apptDate:this.selectedDate,
startTime:this.selectedSlot.startTime,
endTime:this.selectedSlot.startTime,
fName:this.fName,
lName:this.lName,
email:this.email,
phone:this.phone,
slotId:this.selectedSlot.Id
})
.then(()=>{

this.dispatchEvent(
new ShowToastEvent({
title:'Success',
message:'Appointment Booked!',
variant:'success'
})
);

this.showBookModal=false;
this.showSuccessModal=true;
});
}

/*closeSuccessModal(){this.showSuccessModal=false;} */

/*addToCalendar(){

const start = this.selectedDate + "T" + this.selectedSlot.startTime + ":00";
const end = this.selectedDate + "T" + this.selectedSlot.endTime + ":00";

const url = `https://calendar.google.com/calendar/render?action=TEMPLATE
&text=Doctor Appointment
&dates=${start.replace(/[-:]/g,"")}/${end.replace(/[-:]/g,"")}
&details=Appointment Booking`;

window.open(url,'_blank');
} */


closeSuccessModal(){

    // Close success modal
    this.showSuccessModal = false;

    // Go back to initial state
    this.showDepartment = false;
    this.doctors = null;
    this.filteredDepartments = [];
    this.searchKey = '';

    // Reset booking state
    this.selectedDoctor = null;
    this.selectedDoctorDetails = null;
    this.selectedDate = null;
    this.selectedSlot = null;
    this.slots = null;

    // Reset form
    this.showForm = false;
    this.fName = '';
    this.lName = '';
    this.email = '';
    this.phone = '';

    window.scrollTo({ top: 0, behavior: 'smooth' });

}


}




