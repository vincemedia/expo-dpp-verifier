const fs = require('node:fs')
const path = require('node:path')
const targetName = 'QuickScan'

function catalog(labels) {
  const strings = {}
  labels.en.forEach((key, index) => {
    const localizations = {}
    for (const [locale, text] of Object.entries(labels)) {
      localizations[locale] = { stringUnit: { state: 'translated', value: text[index] } }
    }
    strings[key] = { extractionState: 'manual', localizations }
  })
  return JSON.stringify({ sourceLanguage: 'en', strings, version: '1.0' }, null, 2)
}

function withWidget(mod, url, labels) {
  const dir = path.join(mod.modRequest.platformProjectRoot, targetName)
  fs.mkdirSync(dir, { recursive: true })
  for (const file of ['QuickScan.swift', 'QuickScanIntent.swift', 'Info.plist']) {
    const source = fs.readFileSync(path.join(__dirname, 'apple', file), 'utf8')
    fs.writeFileSync(path.join(dir, file), source.replace('__SCAN_URL__', url))
  }
  fs.writeFileSync(path.join(dir, 'Localizable.xcstrings'), catalog(labels))

  const project = mod.modResults
  const objects = project.hash.project.objects
  const host = project.getFirstTarget()
  const bundle = mod.ios.bundleIdentifier + '.QuickScan'
  let target = project.pbxTargetByName(targetName)
  if (!target) {
    // xcode skips creating target dependencies unless these sections exist.
    objects.PBXContainerItemProxy ??= {}
    objects.PBXTargetDependency ??= {}
    const widget = project.addTarget(targetName, 'app_extension', targetName, bundle)
    target = widget.pbxNativeTarget
    const sources = project.addBuildPhase(
      ['QuickScan/QuickScan.swift', 'QuickScan/QuickScanIntent.swift'],
      'PBXSourcesBuildPhase',
      'Sources',
      widget.uuid
    ).buildPhase
    const resources = project.addBuildPhase(
      ['QuickScan/Localizable.xcstrings'],
      'PBXResourcesBuildPhase',
      'Resources',
      widget.uuid
    ).buildPhase
    const group = project.addPbxGroup([], targetName, '"."')
    // node-xcode can serialize unset optional fields as the literal "undefined".
    const clean = ref => {
      for (const key of Object.keys(ref)) if (ref[key] === undefined) delete ref[key]
    }
    clean(objects.PBXFileReference[target.productReference])
    project.addToPbxGroup(group.uuid, project.getFirstProject().firstProject.mainGroup)
    for (const file of [...sources.files, ...resources.files]) {
      const ref = objects.PBXBuildFile[file.value].fileRef
      const entry = objects.PBXFileReference[ref]
      clean(entry)
      if (entry.path.includes('.xcstrings')) entry.lastKnownFileType = 'text.json.xcstrings'
      group.pbxGroup.children.push({ value: ref, comment: entry.name })
    }

    // Only the intent is shared with the host. WidgetKit views stay in the extension.
    const intent = sources.files[1]
    const id = project.generateUuid()
    objects.PBXBuildFile[id] = { ...objects.PBXBuildFile[intent.value] }
    objects.PBXBuildFile[id + '_comment'] = intent.comment
    project.pbxSourcesBuildPhaseObj(host.uuid).files.push({ value: id, comment: intent.comment })
  }
  const configs = objects.XCConfigurationList[target.buildConfigurationList].buildConfigurations
  for (const { value } of configs) {
    Object.assign(objects.XCBuildConfiguration[value].buildSettings, {
      PRODUCT_BUNDLE_IDENTIFIER: '"' + bundle + '"',
      INFOPLIST_FILE: 'QuickScan/Info.plist',
      MARKETING_VERSION: mod.version,
      CURRENT_PROJECT_VERSION: mod.ios.buildNumber || '1',
      APPLICATION_EXTENSION_API_ONLY: 'YES',
      IPHONEOS_DEPLOYMENT_TARGET: '16.4',
      TARGETED_DEVICE_FAMILY: '"1,2"',
      SWIFT_VERSION: '5.0',
      SWIFT_ACTIVE_COMPILATION_CONDITIONS: '"$(inherited) WIDGET_EXTENSION"',
      ...(mod.ios.appleTeamId ? { DEVELOPMENT_TEAM: mod.ios.appleTeamId } : {})
    })
  }
  return mod
}
module.exports = withWidget
