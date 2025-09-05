import requests
import sys
import json
from datetime import datetime

class NoteKhataAPITester:
    def __init__(self, base_url="https://edu-dashboard-12.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.user_data = None
        self.university_id = None
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, dict) and len(str(response_data)) < 500:
                        print(f"   Response: {response_data}")
                    elif isinstance(response_data, list):
                        print(f"   Response: List with {len(response_data)} items")
                    return success, response_data
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test basic health endpoints"""
        print("\n" + "="*50)
        print("TESTING BASIC HEALTH ENDPOINTS")
        print("="*50)
        
        self.run_test("API Root", "GET", "", 200)
        self.run_test("Health Check", "GET", "health", 200)

    def test_authentication(self):
        """Test authentication flow"""
        print("\n" + "="*50)
        print("TESTING AUTHENTICATION")
        print("="*50)
        
        # Test login with admin account
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"username": "admin", "password": "aaaaaaaa"}
        )
        
        if success and 'token' in response:
            self.token = response['token']
            self.user_data = response['user']
            print(f"   Admin token obtained: {self.token[:20]}...")
            
            # Test get current user
            self.run_test("Get Current User", "GET", "auth/me", 200)
        else:
            print("❌ Admin login failed, cannot continue with authenticated tests")
            return False
            
        # Test other user accounts
        for username in ['teacher', 'student']:
            success, response = self.run_test(
                f"{username.title()} Login",
                "POST", 
                "auth/login",
                200,
                data={"username": username, "password": "aaaaaaaa"}
            )
            if success:
                print(f"   {username.title()} login successful")
            
        return True

    def test_universities(self):
        """Test university endpoints"""
        print("\n" + "="*50)
        print("TESTING UNIVERSITY ENDPOINTS")
        print("="*50)
        
        # Get universities
        success, response = self.run_test("Get Universities", "GET", "universities", 200)
        
        if success and response:
            universities = response
            if len(universities) > 0:
                self.university_id = universities[0]['id']
                print(f"   Found {len(universities)} universities")
                print(f"   Using university ID: {self.university_id}")
                
                # Test university structure
                success, structure = self.run_test(
                    "Get University Structure",
                    "GET",
                    f"universities/{self.university_id}/structure",
                    200
                )
                
                if success:
                    print(f"   University structure: {structure}")
                    return structure
            else:
                print("❌ No universities found")
        
        return None

    def test_subjects_and_resources(self, university_structure):
        """Test subjects and resources endpoints"""
        print("\n" + "="*50)
        print("TESTING SUBJECTS AND RESOURCES")
        print("="*50)
        
        if not university_structure or not self.university_id:
            print("❌ Cannot test subjects - no university structure")
            return
            
        levels = university_structure.get('levels', 4)
        semesters_per_level = university_structure.get('semesters_per_level', 2)
        
        subjects_found = []
        
        # Test subjects for each level and semester
        for level in range(1, levels + 1):
            for semester in range(1, semesters_per_level + 1):
                success, response = self.run_test(
                    f"Get Subjects L{level}S{semester}",
                    "GET",
                    f"universities/{self.university_id}/levels/{level}/semesters/{semester}/subjects",
                    200
                )
                
                if success and response:
                    subjects = response
                    print(f"   Level {level}, Semester {semester}: {len(subjects)} subjects")
                    for subject in subjects:
                        print(f"     - {subject['name']} (ID: {subject['id']})")
                        subjects_found.append(subject)
        
        # Test resources for found subjects
        if subjects_found:
            print(f"\n   Testing resources for {len(subjects_found)} subjects...")
            for i, subject in enumerate(subjects_found[:3]):  # Test first 3 subjects
                success, response = self.run_test(
                    f"Get Resources for {subject['name']}",
                    "GET",
                    f"subjects/{subject['id']}/resources",
                    200
                )
                
                if success:
                    resources = response
                    print(f"     {subject['name']}: {len(resources)} resources")
        else:
            print("❌ No subjects found to test resources")

    def test_role_based_access(self):
        """Test role-based access with different user accounts"""
        print("\n" + "="*50)
        print("TESTING ROLE-BASED ACCESS")
        print("="*50)
        
        # Test with teacher account
        success, response = self.run_test(
            "Teacher Login",
            "POST",
            "auth/login", 
            200,
            data={"username": "teacher", "password": "aaaaaaaa"}
        )
        
        if success and 'token' in response:
            teacher_token = response['token']
            teacher_user = response['user']
            
            # Temporarily switch to teacher token
            original_token = self.token
            self.token = teacher_token
            
            print(f"   Teacher university_selected: {teacher_user.get('university_selected')}")
            print(f"   Teacher university_id: {teacher_user.get('university_id')}")
            
            # Test teacher access to pending resources
            self.run_test("Teacher Get Pending Resources", "GET", "resources/pending", 200)
            
            # Switch back to original token
            self.token = original_token
        
        # Test with student account
        success, response = self.run_test(
            "Student Login",
            "POST",
            "auth/login",
            200, 
            data={"username": "student", "password": "aaaaaaaa"}
        )
        
        if success and 'token' in response:
            student_token = response['token']
            student_user = response['user']
            
            # Temporarily switch to student token
            original_token = self.token
            self.token = student_token
            
            print(f"   Student university_selected: {student_user.get('university_selected')}")
            print(f"   Student university_id: {student_user.get('university_id')}")
            
            # Test student access (should fail for pending resources)
            self.run_test("Student Get Pending Resources (Should Fail)", "GET", "resources/pending", 403)
            
            # Switch back to original token
            self.token = original_token

    def run_all_tests(self):
        """Run all tests"""
        print("🚀 Starting NoteKhata API Tests")
        print(f"Testing against: {self.base_url}")
        
        # Basic health checks
        self.test_health_check()
        
        # Authentication tests
        if not self.test_authentication():
            print("\n❌ Authentication failed, stopping tests")
            return False
            
        # University tests
        university_structure = self.test_universities()
        
        # Subjects and resources tests
        self.test_subjects_and_resources(university_structure)
        
        # Role-based access tests
        self.test_role_based_access()
        
        # Print final results
        print("\n" + "="*50)
        print("TEST RESULTS SUMMARY")
        print("="*50)
        print(f"📊 Tests passed: {self.tests_passed}/{self.tests_run}")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return True
        else:
            failed = self.tests_run - self.tests_passed
            print(f"❌ {failed} tests failed")
            return False

def main():
    tester = NoteKhataAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())