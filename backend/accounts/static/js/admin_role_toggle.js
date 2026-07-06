document.addEventListener("DOMContentLoaded", function() {
    const roleSelect = document.getElementById("id_role");
    const subRoleRow = document.querySelector(".field-sub_role");

    if (roleSelect && subRoleRow) {
        function toggleSubRole() {
            // "worker" is the database value for the Worker choice
            if (roleSelect.value === 'worker') {
                subRoleRow.style.display = ""; // Show
            } else {
                subRoleRow.style.display = "none"; // Hide
            }
        }

        // Toggle on page load
        toggleSubRole();

        // Toggle when user changes the dropdown option
        roleSelect.addEventListener("change", toggleSubRole);
    }
});
