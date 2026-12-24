// Run: node scripts/checks/state-names.mjs
import assert from "node:assert/strict"
import { normalizeState as n } from "../../features/summary/states.ts"

// Short forms and spellings → one stored name
for (const [input, want] of [
  ["UP", "UTTAR PRADESH"], ["u.p.", "UTTAR PRADESH"], ["U P", "UTTAR PRADESH"], ["Uttar Pradesh", "UTTAR PRADESH"],
  ["uttar  pradesh ", "UTTAR PRADESH"], ["Uttar Pradesh (UP)", "UTTAR PRADESH"], ["MP", "MADHYA PRADESH"],
  ["HP", "HIMACHAL PRADESH"], ["WB", "WEST BENGAL"], ["TN", "TAMIL NADU"], ["AP", "ANDHRA PRADESH"],
  ["A.P.", "ANDHRA PRADESH"], ["AR", "ARUNACHAL PRADESH"], ["JK", "JAMMU & KASHMIR"], ["J&K", "JAMMU & KASHMIR"],
  ["J & K", "JAMMU & KASHMIR"], ["J and K", "JAMMU & KASHMIR"], ["Jammu and Kashmir", "JAMMU & KASHMIR"],
  ["JAMMU & KASHMIR", "JAMMU & KASHMIR"], ["Jammu Kashmir", "JAMMU & KASHMIR"], ["Orissa", "ODISHA"],
  ["PONDICHERRY", "PUDUCHERRY"], ["New Delhi", "DELHI"], ["Uttaranchal", "UTTARAKHAND"], ["Dehradun (UK)", "UTTARAKHAND"],
  ["Lucknow (UP)", "UTTAR PRADESH"], ["Kolkata", "WEST BENGAL"], ["PUNJAB", "PUNJAB"],
]) assert.equal(n(input), want, input)

// "AP" is Arunachal when the address says so
assert.equal(n("AP", "Naharlagun, Arunachal Pradesh 791110"), "ARUNACHAL PRADESH")
assert.equal(n("AP", "Itanagar"), "ARUNACHAL PRADESH")
assert.equal(n("AP", "Vijayawada"), "ANDHRA PRADESH")

// Blank or "NONE": from the address, only when it names exactly one state
assert.equal(n("NONE", "Cenmarg Kolkata"), "WEST BENGAL")
assert.equal(n("", "Branch- Jhalawar,Laxmi Soni Bhawan, District Jhalawar 326001,,Jhalawar,Rajasthan,326001"), "RAJASTHAN")
assert.equal(n(null, "Near bus stand, West Bengal"), "WEST BENGAL")
assert.equal(n("NONE", "Offsite ATM,Sophitorium College Campus Main Gate,BaniatangiKhordha,"), null) // names no state
assert.equal(n("NONE", "Eluru, AP 534002., Mahabub Nagar, Telangana 534002"), "TELANGANA") // only full names count; see E1720 note
assert.equal(n("NONE", "Hyderabad Road, Lucknow, Uttar Pradesh"), null) // two states named: no guess
assert.equal(n("NONE"), null)
// Two-letter words inside an address are not states
assert.equal(n("", "Plot 4, as per map, or near UP gate"), null)
// Unknown stays unknown
assert.equal(n("Atlantis"), null)

console.log("state-names ok")
