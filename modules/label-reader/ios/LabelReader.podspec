Pod::Spec.new do |s|
  s.name = 'LabelReader'
  s.version = '1.0.0'
  s.summary = 'Local label recognition for Passcheck'
  s.author = 'Passcheck contributors'
  s.homepage = 'https://github.com/vincemedia/expo-dpp-verifier'
  s.source = { :git => s.homepage + '.git' }
  s.license = 'Apache-2.0'
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision'
  s.source_files = '*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
